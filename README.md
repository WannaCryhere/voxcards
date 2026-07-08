# VoxCards [AI Voice Flashcards for Dev Interviews]

A dead-simple, high-performance web app for practicing technical interviews with your voice. You speak the answer, the backend transcribes it via Whisper, scores it using Claude, and logs the attempt into Supabase.

I built this over a weekend to experiment with native browser audio workflows, AI chaining latencies, and serverless data integrity.

---

## How it works under the hood

* **The AI Pipeline:** Audio blobs hit a single Next.js Route Handler. It handles multi-part form data, fires the binary to OpenAI Whisper for transcription, passes the text to Claude with a strict JSON system prompt, and returns the evaluation.
* **Zero-Config Sandbox Mode:** If you don't have OpenAI/Anthropic API keys set up, the backend automatically intercepts the request and falls back to a deterministic mock pipeline. This lets you test the full recording-to-result UI loop immediately without burning LLM credits.
* **Cross-Browser Audio Capture:** Native HTML5 `MediaRecorder` pipeline that checks `MediaRecorder.isTypeSupported` on the fly to gracefully fall back between `audio/webm` and `audio/ogg` depending on whether you are on Chrome, Firefox, or Safari.
* **Protected Database Layer:** Client components have zero direct write access to the database. All attempts are saved server-side using a Supabase `service_role` client to prevent anyone from spoofing interview scores via the frontend.

---

## 🧠 Smart Engineering Choices (Why I built it this way)

### 1. Eliminating Race Conditions
The frontend recording logic is structured as a strict state machine (`idle` ➔ `recording` ➔ `processing` ➔ `success`). While the audio binary is uploading, all UI controls are frozen to prevent users from double-clicking and breaking the fetch stream.

### 2. Shaving Off Latency
Chaining two external AI APIs sequentially can cause significant network lag. To keep the UX snappy, the Supabase database insert runs asynchronously right before the serverless request thread resolves, so the user gets their visual score without being blocked by DB execution overhead.

---

## Start

### 1. Install & Run
```
git clone https://github.com/WannaCryhere/voxcards
cd voxcards
npm install
npm run dev
```

### 2. Set up `.env.local`
```
NEXT_PUBLIC_SUPABASE_URL=https://supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-server-side-key
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
```
