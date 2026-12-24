import type { Experience } from '@/lib/plans/answers'
import Choice from './Choice'

const OPTIONS: { id: Experience; label: string; detail: string }[] = [
  { id: 'new', label: 'I’m new to the gym', detail: 'Never been, or only a few visits' },
  { id: 'some', label: 'I’ve trained before', detail: 'A few months or more, even on and off, and I know the main exercises' },
]

export default function ExperienceStep({ value, onChange }: { value?: Experience; onChange: (e: Experience) => void }) {
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Your gym experience</legend>
      {OPTIONS.map(o => (
        <Choice key={o.id} type="radio" name="experience" checked={value === o.id} onChange={() => onChange(o.id)} label={o.label} detail={o.detail} />
      ))}
    </fieldset>
  )
}
