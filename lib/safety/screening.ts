import type { StressArea } from '../exercises/types.ts'

// Health screening. Rules, not AI: the same answers always give the same result.
// Based on the PAR-Q+ 2025 general questions and NHS guidance; see docs/safety-rules.md.
// FitBuddy never diagnoses. When in doubt it sends people to a professional.

export const HEALTH_FLAGS = [
  'heart_or_chest_pain',
  'dizziness_or_fainting',
  'supervised_exercise_only',
  'recent_surgery',
  'pregnant_or_postnatal',
  'injury_or_pain',
  'high_blood_pressure',
  'diabetes',
  'other_condition',
] as const
export type HealthFlag = (typeof HEALTH_FLAGS)[number]

export const INJURY_AREAS = ['knee', 'lower_back', 'shoulder', 'wrist', 'other'] as const
export type InjuryArea = (typeof INJURY_AREAS)[number]

export type ScreeningAnswers = {
  isAdult: boolean
  flags: HealthFlag[]
  /** The person actively ticked "None of these". Silence never counts as healthy. */
  noneApply: boolean
  injuryAreas?: InjuryArea[]
  /** They confirmed a health professional has said they can exercise. */
  clearedByProfessional?: boolean
}

export type Restrictions = {
  /** Fewer sets, lighter weights, first-timer exercises only. */
  gentle: boolean
  avoidStress: StressArea[]
  avoidLyingFlat: boolean
  avoidStaticHolds: boolean
}

export type ScreeningResult =
  | { outcome: 'not_eligible' | 'incomplete' | 'see_professional_first'; messages: string[] }
  | { outcome: 'ok'; restrictions: Restrictions; messages: string[] }

/** No plan at all until a professional has said yes. */
const NEEDS_CLEARANCE: HealthFlag[] = [
  'heart_or_chest_pain',
  'dizziness_or_fainting',
  'supervised_exercise_only',
  'recent_surgery',
  'pregnant_or_postnatal',
]

const GENTLE: HealthFlag[] = [...NEEDS_CLEARANCE, 'injury_or_pain', 'high_blood_pressure']

export const STOP_MESSAGE =
  'Stop if you feel chest pain, dizziness, faintness, unusual breathlessness or sharp pain. If chest pain does not go away, call emergency services (999 in the UK, 112 in India).'

const ADVICE: Partial<Record<HealthFlag, string>> = {
  injury_or_pain:
    'We left out exercises that load the area you told us about. See a GP or physiotherapist about pain that is new, severe or not improving.',
  high_blood_pressure:
    'Check with your GP before you start. Keep breathing as you lift: holding your breath can push your blood pressure up.',
  diabetes:
    'Check with your diabetes team before you start, especially if you take insulin or tablets that can cause low blood sugar. They can help you plan for hypos.',
  other_condition: 'Check with your GP that a beginner strength plan is right for you.',
  pregnant_or_postnatal:
    'Tell gym staff you are pregnant or have recently given birth. Follow your midwife or doctor’s advice over anything in this app.',
}

export function screen(answers: ScreeningAnswers): ScreeningResult {
  if (answers.isAdult !== true) {
    return { outcome: 'not_eligible', messages: ['FitBuddy is for people aged 18 and over.'] }
  }

  const known = answers.flags.filter(f => HEALTH_FLAGS.includes(f))
  // An answer we do not recognise must never be read as "healthy".
  if (known.length !== answers.flags.length) {
    return { outcome: 'incomplete', messages: ['Please answer the health questions again.'] }
  }
  if (known.length === 0 && answers.noneApply !== true) {
    return {
      outcome: 'incomplete',
      messages: ['Please answer the health questions, or choose "None of these".'],
    }
  }

  const flags = new Set(known)
  const areas = answers.injuryAreas ?? []
  if (flags.has('injury_or_pain') && areas.length === 0) {
    return { outcome: 'incomplete', messages: ['Please tell us where the injury or pain is.'] }
  }
  // We cannot tell which exercises would be safe for an area we do not know.
  const unknownArea =
    flags.has('injury_or_pain') &&
    areas.some(a => a === 'other' || !INJURY_AREAS.includes(a))

  // Pain in many places is beyond what leaving out exercises can handle.
  const manyAreas = flags.has('injury_or_pain') && new Set(areas).size >= 3

  const needsClearance = unknownArea || manyAreas || NEEDS_CLEARANCE.some(f => flags.has(f))
  if (needsClearance && answers.clearedByProfessional !== true) {
    return {
      outcome: 'see_professional_first',
      messages: [
        'Please speak to your GP, midwife or physiotherapist before you start. Once they say you can exercise, come back and we will build you a gentle plan.',
      ],
    }
  }

  const pregnancy = flags.has('pregnant_or_postnatal')
  return {
    outcome: 'ok',
    restrictions: {
      gentle: GENTLE.some(f => flags.has(f)),
      avoidStress: flags.has('injury_or_pain')
        ? areas.filter((a): a is StressArea => a !== 'other')
        : [],
      avoidLyingFlat: pregnancy,
      avoidStaticHolds: flags.has('high_blood_pressure') || flags.has('heart_or_chest_pain'),
    },
    messages: [...known.flatMap(f => ADVICE[f] ?? []), STOP_MESSAGE],
  }
}
