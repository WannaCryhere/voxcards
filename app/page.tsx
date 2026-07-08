'use client'

import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Mic, Loader2, ArrowRight } from 'lucide-react'

const DECK = {
  name: 'React Core',
  questions: [
    'What is the difference between useMemo and useCallback?',
    'Explain the rules of hooks and why they exist.',
    'What is reconciliation and how does the virtual DOM work?',
    'When would you use useRef instead of useState?',
  ],
}

type Status = 'idle' | 'recording' | 'processing' | 'success' | 'error'

type Result = {
  score: number
  transcription: string
  feedback: string
  betterVersion: string
}

export default function Home() {
  const [index, setIndex] = useState(0)
  const [status, setStatus] = useState<Status>('idle')
  const [result, setResult] = useState<Result | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const question = DECK.questions[index]

  async function startRecording() {
    setResult(null)
    setErrorMsg('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        // Гасим микрофон, чтобы пропал индикатор записи в браузере.
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        await sendForEvaluation(blob)
      }

      recorder.start()
      mediaRecorderRef.current = recorder
      setStatus('recording')
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setStatus('error')
      setErrorMsg('Не удалось получить доступ к микрофону: ' + message)
    }
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop()
    setStatus('processing')
  }

  async function sendForEvaluation(blob: Blob) {
    try {
      const form = new FormData()
      form.append('audio', blob, 'answer.webm')
      form.append('question', question)

      const res = await fetch('/api/evaluate', { method: 'POST', body: form })
      if (!res.ok) throw new Error(`Server responded ${res.status}`)

      const data = (await res.json()) as Result
      setResult(data)
      setStatus('success')
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setStatus('error')
      setErrorMsg('Ошибка при оценке ответа: ' + message)
    }
  }

  function nextQuestion() {
    setIndex((i) => (i + 1) % DECK.questions.length)
    setStatus('idle')
    setResult(null)
    setErrorMsg('')
  }

  return (
    <main className="min-h-screen bg-muted/40 flex items-center justify-center p-6">
      <Card className="w-full max-w-xl shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardDescription className="uppercase tracking-widest text-xs">
                Mock Interview Deck
              </CardDescription>
              <CardTitle className="text-2xl">{DECK.name}</CardTitle>
            </div>
            <Badge variant="secondary">
              {index + 1} / {DECK.questions.length}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Карточка вопроса */}
          <div className="rounded-lg border bg-card p-6 min-h-[110px] flex items-center">
            <p className="text-lg font-medium leading-relaxed">{question}</p>
          </div>

          {/* Состояния записи */}
          <div className="flex flex-col items-center gap-4">
            {status === 'idle' && (
              <Button size="lg" onClick={startRecording}>
                <Mic className="mr-2 h-4 w-4" />
                Начать запись ответа
              </Button>
            )}

            {status === 'recording' && (
              <Button
                size="lg"
                variant="destructive"
                onClick={stopRecording}
                className="gap-3"
              >
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-300 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-red-100" />
                </span>
                Остановить и отправить
              </Button>
            )}

            {status === 'processing' && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
                Обработка (Whisper → Claude)…
              </div>
            )}

            {status === 'error' && (
              <div className="text-center space-y-3">
                <p className="text-destructive text-sm">{errorMsg}</p>
                <Button variant="outline" onClick={() => setStatus('idle')}>
                  Попробовать снова
                </Button>
              </div>
            )}
          </div>

          {/* Результат */}
          {status === 'success' && result && (
            <div className="space-y-5">
              <Separator />

              <div className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-muted-foreground uppercase tracking-widest">
                    Оценка
                  </span>
                  <span className="text-3xl font-black">
                    {result.score}
                    <span className="text-lg text-muted-foreground">/100</span>
                  </span>
                </div>
                <Progress value={result.score} />
              </div>

              <ResultBlock
                title="Ваш ответ (транскрипция)"
                body={result.transcription}
              />
              <ResultBlock title="Обратная связь" body={result.feedback} accent />
              <ResultBlock
                title="Как лучше ответить"
                body={result.betterVersion}
              />
            </div>
          )}
        </CardContent>

        {status === 'success' && (
          <CardFooter>
            <Button className="w-full" onClick={nextQuestion}>
              Следующий вопрос
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardFooter>
        )}
      </Card>
    </main>
  )
}

function ResultBlock({
  title,
  body,
  accent = false,
}: {
  title: string
  body: string
  accent?: boolean
}) {
  return (
    <div
      className={`rounded-lg border p-4 ${
        accent ? 'border-primary/40 bg-primary/5' : 'bg-card'
      }`}
    >
      <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
        {title}
      </p>
      <p className="text-sm leading-relaxed">{body}</p>
    </div>
  )
}
