import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

const OPENAI_KEY = process.env.OPENAI_API_KEY
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY

type Evaluation = {
  score: number
  transcription: string
  feedback: string
  betterVersion: string
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const audio = formData.get('audio')
    const question = (formData.get('question') as string) ?? ''

    if (!(audio instanceof Blob)) {
      return NextResponse.json(
        { error: 'No audio file provided in formData' },
        { status: 400 }
      )
    }

    // 1) STT: audio -> text через OpenAI Whisper.
    const transcription = await transcribe(audio)

    // 2) Оценка ответа через Anthropic Claude -> строгий JSON.
    const evaluation = await evaluate(question, transcription)

    // 3) Логируем попытку в Supabase.
    const { error: dbError } = await supabaseAdmin.from('attempts').insert({
      question,
      score: evaluation.score,
      transcription: evaluation.transcription,
      feedback: evaluation.feedback,
      better_version: evaluation.betterVersion,
    })
    if (dbError) {
      // Не роняем ответ пользователю из-за ошибки логирования — просто пишем в консоль.
      console.error('Supabase insert error:', dbError.message)
    }

    return NextResponse.json(evaluation, { status: 200 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error('evaluate route error:', message)
    return NextResponse.json(
      { error: 'Failed to evaluate answer' },
      { status: 500 }
    )
  }
}

// --- Whisper (audio -> text) ---
async function transcribe(audio: Blob): Promise<string> {
  // Если ключа нет — возвращаем реалистичный мок, чтобы приложение работало из коробки.
  if (!OPENAI_KEY) {
    return 'useMemo memoizes a computed value while useCallback memoizes a function reference so it stays stable between renders.'
  }

  const body = new FormData()
  body.append('file', audio, 'answer.webm')
  body.append('model', 'whisper-1')

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${OPENAI_KEY}` },
    body,
  })

  if (!res.ok) {
    const txt = await res.text()
    throw new Error(`Whisper failed: ${res.status} ${txt}`)
  }

  const data = (await res.json()) as { text: string }
  return data.text
}

// --- Claude (оценка текста -> строгий JSON) ---
async function evaluate(
  question: string,
  transcription: string
): Promise<Evaluation> {
  // Мок-режим без ключа.
  if (!ANTHROPIC_KEY) {
    return {
      score: 85,
      transcription,
      feedback:
        'Great explanation of memoization, but you forgot to mention dependency arrays.',
      betterVersion:
        'useMemo caches the calculated value, while useCallback caches the actual function instance between renders.',
    }
  }

  const prompt = `You are a strict senior React interviewer.
Question: "${question}"
Candidate's spoken answer (transcribed): "${transcription}"

Evaluate the answer. Respond with ONLY a JSON object, no prose, no markdown fences, in exactly this shape:
{"score": <0-100 integer>, "feedback": "<one paragraph of constructive feedback>", "betterVersion": "<an ideal concise answer>"}`

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-5',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
    }),
  })

  if (!res.ok) {
    const txt = await res.text()
    throw new Error(`Claude failed: ${res.status} ${txt}`)
  }

  const data = (await res.json()) as { content: { text: string }[] }
  const raw = data.content?.[0]?.text ?? '{}'

  // Claude может обернуть JSON в ```json ... ``` — вырезаем на всякий случай.
  const jsonStr = raw.replace(/```json|```/g, '').trim()
  const parsed = JSON.parse(jsonStr) as Omit<Evaluation, 'transcription'>

  return {
    score: parsed.score,
    transcription,
    feedback: parsed.feedback,
    betterVersion: parsed.betterVersion,
  }
}
