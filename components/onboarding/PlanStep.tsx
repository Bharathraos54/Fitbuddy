import { useState } from 'react'
import PlanView from '@/components/plan/PlanView'
import { TEXT_BUTTON } from '@/components/Screen'
import type { Draft } from '@/lib/plans/draft'
import { PLAN_TEXT, type PlanType } from '@/lib/plans/engine'
import Choice from './Choice'

export default function PlanStep({ draft, type, onChoose }: { draft: Draft; type: PlanType; onChoose: (t: PlanType) => void }) {
  const recommended = draft.options[0]
  const chosen = draft.options.find(o => o.type === type) ?? recommended
  const others = draft.options.length - 1
  const [open, setOpen] = useState(chosen !== recommended)

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-accent-soft p-4 text-sm text-accent-ink">
        <p className="font-semibold">We recommend {PLAN_TEXT[recommended.type].title.toLowerCase()}</p>
        <p className="mt-1">{draft.reason}</p>
      </div>

      {others > 0 && !open && (
        <button type="button" onClick={() => setOpen(true)} className={TEXT_BUTTON}>
          See {others} other {others === 1 ? 'option' : 'options'}
        </button>
      )}
      {open && (
        <fieldset className="space-y-2">
          <legend className="mb-2 font-semibold">Choose your plan</legend>
          {draft.options.map(o => (
            <Choice
              key={o.type}
              type="radio"
              name="plan"
              checked={o === chosen}
              onChange={() => onChoose(o.type)}
              label={PLAN_TEXT[o.type].title}
              detail={`Good if ${PLAN_TEXT[o.type].goodIf} Trade-off: ${PLAN_TEXT[o.type].tradeOff}`}
              badge={o === recommended ? 'Recommended' : undefined}
            />
          ))}
        </fieldset>
      )}

      <PlanView key={chosen.type} type={chosen.type} plan={chosen.plan} />

      <section aria-label="Before you start" className="space-y-2 rounded-2xl border border-line bg-white p-4 text-sm">
        <h3 className="font-semibold">Before you start</h3>
        {draft.messages.map(m => (
          <p key={m}>{m}</p>
        ))}
        <p className="text-muted">FitBuddy gives general fitness guidance, not medical advice.</p>
      </section>
    </div>
  )
}
