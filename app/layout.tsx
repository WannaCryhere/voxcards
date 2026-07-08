import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'VoxCards — AI Voice Flashcards',
  description: 'Practice technical interviews out loud. Whisper + Claude scoring.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
