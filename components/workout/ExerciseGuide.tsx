'use client'

import { useState } from 'react'
import type { Exercise } from '@/lib/exercises/types'

export type Drawing = { start: string; finish: string | null }

export function Drawings({ exercise, drawing }: { exercise: Exercise; drawing?: Drawing }) {
  const [broken, setBroken] = useState(false)
  if (!drawing || broken) return null
  const pictures = [
    { src: drawing.start, label: 'Start' },
    ...(drawing.finish ? [{ src: drawing.finish, label: 'Finish' }] : []),
  ]
  return (
    <figure className="rounded-2xl border border-line bg-white p-3">
      <div className="flex justify-center gap-3">
        {pictures.map(p => (
          <div key={p.label} className="max-w-1/2 flex-1 text-center text-xs font-semibold text-muted">
            {/* Small files straight from our storage, so there is nothing for next/image to improve. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.src} alt={`${exercise.name}: ${p.label.toLowerCase()} position`} onError={() => setBroken(true)} className="mx-auto h-40 w-full object-contain" />
            {p.label}
          </div>
        ))}
      </div>
      <figcaption className="mt-2 text-center text-xs text-muted">
        Exercise data by{' '}
        <a href="https://repdb.co" target="_blank" rel="noreferrer" className="underline">RepDB (repdb.co)</a>
      </figcaption>
    </figure>
  )
}

/** Keeps the instructions one tap away for someone who has done this exercise before. */
export function Folded({ children }: { children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between rounded-2xl border border-line bg-white px-4 font-semibold [&::-webkit-details-marker]:hidden">
        Instructions and video
        <span aria-hidden className="text-muted transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="mt-5 space-y-5">{children}</div>
    </details>
  )
}

export function Cues({ exercise }: { exercise: Exercise }) {
  return (
    <section>
      <h2 className="mb-2 font-semibold">How to do it</h2>
      <ol className="space-y-2">
        {exercise.cues.map((cue, i) => (
          <li key={cue} className="flex gap-3">
            <span aria-hidden className="flex size-6 flex-none items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">{i + 1}</span>
            <span>{cue}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function MoreHelp({ exercise }: { exercise: Exercise }) {
  return (
    <section className="space-y-4 rounded-2xl border border-line bg-white p-4 text-sm">
      <div>
        <h2 className="font-semibold">Common mistakes</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">{exercise.mistakes.map(m => <li key={m}>{m}</li>)}</ul>
      </div>
      <div>
        <h2 className="font-semibold">Where you should feel it</h2>
        <p className="mt-1">{exercise.feel}</p>
      </div>
      <div>
        <h2 className="font-semibold">Why it’s in your plan</h2>
        <p className="mt-1">{exercise.why}</p>
      </div>
    </section>
  )
}

/** Nothing loads from YouTube until the person asks for the video. */
export function Video({ exercise }: { exercise: Exercise }) {
  const [open, setOpen] = useState(false)
  const video = exercise.video
  if (!video?.approved) return null
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="min-h-13 w-full rounded-2xl border border-ink px-5 font-semibold">
        ▶ Watch a video{video.seconds ? ` (${video.seconds} seconds)` : ''}
      </button>
    )
  }
  return (
    <div className="space-y-2">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?playsinline=1`}
        title={`How to do: ${exercise.name}`}
        allow="encrypted-media; fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        className={`mx-auto rounded-2xl bg-ink ${video.vertical ? 'aspect-9/16 w-64' : 'aspect-video w-full'}`}
      />
      <p className="text-center text-xs text-muted">
        Video by {video.channel}.{' '}
        <a href={`https://www.youtube.com/watch?v=${video.youtubeId}`} target="_blank" rel="noreferrer" className="underline">Open in YouTube</a>
      </p>
    </div>
  )
}
