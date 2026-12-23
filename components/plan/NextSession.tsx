'use client'

import Link from 'next/link'
import { useSyncExternalStore } from 'react'
import { HEADING, PRIMARY_BUTTON } from '@/components/Screen'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

type Props = {
  href: string
  name: string
  detail: string
  started: boolean
  /** When the last workout was finished, if ever. */
  lastFinished: string | null
  /** Suggested days, like "Mon". */
  days: string[]
}

/** The server doesn't know what day it is for this person, so the heading settles in the browser. */
const useToday = () =>
  useSyncExternalStore(
    () => () => {},
    () => new Date().toDateString(),
    () => null
  )

function heading(today: string | null, { started, lastFinished, days, name }: Props): { title: string; note?: string; rest?: boolean; done?: boolean } {
  if (started) return { title: `Carry on: ${name}`, note: 'You’ve already started this one.' }
  if (!today) return { title: `Next: ${name}` }
  const weekday = new Date(today).getDay()
  const ahead = [1, 2, 3, 4, 5, 6, 7].find(n => days.includes(WEEKDAYS[(weekday + n) % 7])) ?? 1
  const next = ahead === 1 ? 'tomorrow' : FULL[(weekday + ahead) % 7]
  if (lastFinished && new Date(lastFinished).toDateString() === today) {
    return { title: 'Done for today', note: `Nice work. Rest now, and do ${name} next. We suggest ${next}.`, rest: true, done: true }
  }
  if (days.includes(WEEKDAYS[weekday])) return { title: `Today: ${name}` }
  return { title: 'Rest day', note: `Next is ${name}. We suggest ${next}, but you can do it today if that suits you better.`, rest: true }
}

export default function NextSession(props: Props) {
  const { title, note, rest, done } = heading(useToday(), props)
  return (
    <section aria-label="Next session" className="space-y-3 rounded-2xl border border-line bg-white p-4">
      <div>
        <h2 className={`${HEADING} text-xl`}>{title}</h2>
        {!done && <p className="mt-1 text-sm text-muted">{props.detail}</p>}
        {note && <p className="mt-2 text-sm">{note}</p>}
      </div>
      <Link
        href={props.href}
        className={rest ? 'block min-h-13 rounded-2xl border border-ink px-5 py-3.5 text-center font-semibold' : PRIMARY_BUTTON}
      >
        {props.started ? 'Carry on' : rest ? `See ${props.name}` : 'Start'}
      </Link>
    </section>
  )
}
