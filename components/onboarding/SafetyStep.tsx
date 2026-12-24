import type { HealthFlag, InjuryArea, ScreeningAnswers } from '@/lib/safety/screening'
import { screen } from '@/lib/safety/screening'
import Choice from './Choice'

export type HealthForm = Omit<ScreeningAnswers, 'isAdult'> & { consent: boolean }
export const EMPTY_HEALTH: HealthForm = {
  consent: false,
  flags: [],
  noneApply: false,
  injuryAreas: [],
  clearedByProfessional: false,
}

const FLAGS: { id: HealthFlag; label: string }[] = [
  { id: 'heart_or_chest_pain', label: 'A heart condition, or chest pain' },
  { id: 'dizziness_or_fainting', label: 'Dizziness or fainting in the last 12 months' },
  { id: 'supervised_exercise_only', label: 'Told to exercise only under medical supervision' },
  { id: 'recent_surgery', label: 'Surgery in the last 6 months' },
  { id: 'pregnant_or_postnatal', label: 'Pregnant, or gave birth in the last 6 months' },
  { id: 'injury_or_pain', label: 'An injury, or pain in a joint, bone or muscle' },
  { id: 'high_blood_pressure', label: 'High blood pressure' },
  { id: 'diabetes', label: 'Diabetes' },
  { id: 'other_condition', label: 'Another condition, such as thyroid or PCOS' },
]
const AREAS: { id: InjuryArea; label: string }[] = [
  { id: 'knee', label: 'Knee' },
  { id: 'lower_back', label: 'Lower back' },
  { id: 'shoulder', label: 'Shoulder' },
  { id: 'wrist', label: 'Wrist' },
  { id: 'other', label: 'Somewhere else' },
]

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter(x => x !== item) : [...list, item])

/** Shown once their answers mean a professional has to say yes first. */
export const needsClearance = (h: HealthForm) =>
  screen({ ...h, isAdult: true, clearedByProfessional: false }).outcome === 'see_professional_first'

export default function SafetyStep({ value, onChange }: { value: HealthForm; onChange: (v: HealthForm) => void }) {
  const set = (change: Partial<HealthForm>) => onChange({ ...value, ...change })
  // Turning a question off also drops what it asked for.
  const setFlags = (flags: HealthFlag[]) =>
    set({
      flags,
      noneApply: false,
      clearedByProfessional: false,
      injuryAreas: flags.includes('injury_or_pain') ? value.injuryAreas : [],
    })

  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-2xl border border-line bg-white p-4 text-sm text-muted">
        <p>Your answers decide which exercises to leave out. We use them once and don’t keep them. We
          also use your age, sex, height and weight, which we save in your profile.</p>
        <p>
          From your health answers we only save what your plan must avoid, such as “no knee exercises”. It is deleted with your account. Until you save, the plan stays on this device for up to a day.
        </p>
        <p>
          Your health answers are never shared with AI. If AI helps write your plan, it sees only a broad age group and size
          range, never your exact age, height or weight.
        </p>
        <p><a href="/privacy" target="_blank" className="underline">More about your privacy</a></p>
      </div>
      <Choice
        type="checkbox"
        name="consent"
        checked={value.consent}
        // Withdrawing consent clears every health answer straight away.
        onChange={() => onChange(value.consent ? EMPTY_HEALTH : { ...value, consent: true })}
        label="I agree to FitBuddy using my health answers, age, sex, height and weight to build my plan"
      />

      {value.consent && (
        <>
          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold">Do any of these apply to you?</legend>
            {FLAGS.map(f => (
              <div key={f.id} className="space-y-2">
                <Choice
                  type="checkbox"
                  name={f.id}
                  checked={value.flags.includes(f.id)}
                  onChange={() => setFlags(toggle(value.flags, f.id))}
                  label={f.label}
                />
                {f.id === 'injury_or_pain' && value.flags.includes(f.id) && (
                  <fieldset className="ml-4 space-y-2 border-l-2 border-line pl-3">
                    <legend className="py-1 text-sm font-semibold">Where?</legend>
                    {AREAS.map(a => (
                      <Choice
                        key={a.id}
                        type="checkbox"
                        name={`area-${a.id}`}
                        checked={value.injuryAreas?.includes(a.id) ?? false}
                        onChange={() =>
                          set({ injuryAreas: toggle(value.injuryAreas ?? [], a.id), clearedByProfessional: false })
                        }
                        label={a.label}
                      />
                    ))}
                  </fieldset>
                )}
              </div>
            ))}
            <Choice
              type="checkbox"
              name="none"
              checked={value.noneApply}
              onChange={() =>
                set({ noneApply: !value.noneApply, flags: [], injuryAreas: [], clearedByProfessional: false })
              }
              label="None of these"
            />
          </fieldset>

          {needsClearance(value) && (
            <div role="status" className="space-y-3 rounded-2xl border border-accent bg-accent-soft p-4 text-accent-ink">
              <p className="text-sm">
                Please speak to your GP, midwife or physiotherapist before you start. If they have already said
                yes, tell us here and we’ll build a gentle plan.
              </p>
              <Choice
                type="checkbox"
                name="cleared"
                checked={value.clearedByProfessional ?? false}
                onChange={() => set({ clearedByProfessional: !value.clearedByProfessional })}
                label="A health professional has said I can exercise"
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
