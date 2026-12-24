import type { Feel } from '@/lib/workouts/progression'

const CHOICES: { feel: Feel; label: string; hint: string }[] = [
  { feel: 'easy', label: 'Easy', hint: 'Could do lots more' },
  { feel: 'right', label: 'Just right', hint: 'A good challenge' },
  { feel: 'hard', label: 'Hard', hint: 'Only just managed' },
]

export default function FeelPicker({ value, busy, onPick }: { value: Feel | null; busy: boolean; onPick: (feel: Feel) => void }) {
  return (
    <section aria-labelledby="feel">
      <h2 id="feel" className="mb-2 font-semibold">How did that feel?</h2>
      <div className="grid grid-cols-3 gap-2">
        {CHOICES.map(c => (
          <button
            key={c.feel}
            type="button"
            aria-pressed={value === c.feel}
            disabled={busy}
            onClick={() => onPick(c.feel)}
            className={`min-h-16 rounded-2xl border px-2 py-2.5 ${value === c.feel ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-white'}`}
          >
            <span className="block font-semibold">{c.label}</span>
            <span className={`block text-xs ${value === c.feel ? '' : 'text-muted'}`}>{c.hint}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
