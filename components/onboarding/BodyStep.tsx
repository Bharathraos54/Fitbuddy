import { useState } from 'react'
import type { Sex } from '@/lib/plans/answers'
import { ADULT_AGE, BODY_RANGES, parseBody, type Body } from '@/lib/plans/body'
import Choice from './Choice'

export type BodyForm = { age: string; heightCm: string; weightKg: string }
export const EMPTY_BODY: BodyForm = { age: '', heightCm: '', weightKg: '' }

const number = (text: string) => (text.trim() === '' ? null : Number(text))
export const toBody = (form: BodyForm): Body | null =>
  parseBody({ age: number(form.age), heightCm: number(form.heightCm), weightKg: number(form.weightKg) })

const FIELDS: { id: keyof BodyForm; label: string; unit: string; decimal?: boolean }[] = [
  { id: 'age', label: 'Age', unit: 'years' },
  { id: 'heightCm', label: 'Height (optional)', unit: 'cm' },
  { id: 'weightKg', label: 'Weight (optional)', unit: 'kg', decimal: true },
]

function problem(form: BodyForm, id: keyof BodyForm): string {
  const value = number(form[id])
  const { min, max } = BODY_RANGES[id]
  if (id === 'age' && value !== null && value < ADULT_AGE) return 'FitBuddy is for people aged 18 and over.'
  if (value === null) {
    const other = id === 'heightCm' ? form.weightKg : id === 'weightKg' ? form.heightCm : ''
    return other ? 'Please fill in both height and weight, or leave both empty.' : ''
  }
  if (!(value >= min && value <= max) || (id === 'age' && !Number.isInteger(value))) {
    return `Enter a number from ${min} to ${max}.`
  }
  return ''
}

const SEX_OPTIONS: { id: Sex; label: string }[] = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'not_said', label: 'Prefer not to say' },
]

type Props = { value: BodyForm; onChange: (v: BodyForm) => void; sex: Sex; onSexChange: (s: Sex) => void }

export default function BodyStep({ value, onChange, sex, onSexChange }: Props) {
  // Wait until they leave a field before pointing out a problem.
  const [left, setLeft] = useState<(keyof BodyForm)[]>([])
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Your age sets how gently you start. Height and weight help us pick exercises that suit your body. We
        save these answers in your profile.
      </p>
      <p className="text-sm text-muted">
        If AI helps write your plan, we share only a broad age group and size range with it, never your exact
        age, height or weight, and never your sex.
      </p>
      {FIELDS.map(f => {
        const error = left.includes(f.id) ? problem(value, f.id) : ''
        return (
          <div key={f.id}>
            <label htmlFor={f.id} className="font-semibold">{f.label}</label>
            <div className="mt-1 flex items-center gap-3">
              <input
                id={f.id}
                type="text"
                inputMode={f.decimal ? 'decimal' : 'numeric'}
                autoComplete="off"
                maxLength={5}
                value={value[f.id]}
                onChange={e => onChange({ ...value, [f.id]: e.target.value.replace(',', '.').replace(/[^\d.]/g, '') })}
                onBlur={() => setLeft([...left, f.id])}
                aria-describedby={`${f.id}-note`}
                className="min-h-12 w-32 rounded-xl border border-line bg-white px-4 text-base focus:outline-3 focus:outline-blue-600"
              />
              <span className="text-muted">{f.unit}</span>
            </div>
            <p id={`${f.id}-note`} aria-live="polite" className="mt-1 text-sm font-medium text-red-700">{error}</p>
          </div>
        )
      })}
      <fieldset>
        <legend className="font-semibold">Sex (optional)</legend>
        <p className="mt-1 mb-2 text-sm text-muted">
          Only used to suggest your first weights. If you’d rather not say, we start lighter.
        </p>
        <div className="grid grid-cols-3 gap-2">
          {SEX_OPTIONS.map(o => (
            <Choice key={o.id} compact type="radio" name="sex" checked={sex === o.id} onChange={() => onSexChange(o.id)} label={o.label} />
          ))}
        </div>
      </fieldset>
    </div>
  )
}
