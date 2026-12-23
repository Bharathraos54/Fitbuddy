export type Place = 'large_gym' | 'small_gym' | 'home_dumbbells'

export type Pattern =
  | 'squat'
  | 'lunge'
  | 'hinge'
  | 'leg_isolation'
  | 'push'
  | 'overhead_push'
  | 'pull'
  | 'arms'
  | 'core'
  | 'cardio'

/** Body areas an exercise puts meaningful load on. Our own judgement, not RepDB's tags. */
export type StressArea = 'knee' | 'lower_back' | 'shoulder' | 'wrist'

/** 1 = first-timer, 2 = comfortable with the basics, 3 = harder progression. */
export type Level = 1 | 2 | 3

export type Measure = 'reps' | 'seconds' | 'minutes'

export type Load =
  | { kind: 'none' }
  /** On these machines more weight makes the exercise easier, so plans never set a number. */
  | { kind: 'assistance' }
  /**
   * startKg: a light first weight. maxStartKg: the most a plan may prescribe on day one.
   * For dumbbells held in both hands, the weight is per dumbbell.
   */
  | { kind: 'weight'; startKg: number; maxStartKg: number; stepKg: number; perHand?: boolean }

export type Exercise = {
  id: string
  name: string
  repdbId: string
  pattern: Pattern
  equipment: string
  places: Place[]
  level: Level
  stress: StressArea[]
  /** Lying flat, on the back or front, is avoided in pregnancy. */
  lyingFlat?: boolean
  /** Long static holds are avoided with high blood pressure. */
  staticHold?: boolean
  perSide?: boolean
  measure: Measure
  target: { min: number; max: number }
  load: Load
  why: string
  cues: [string, string, string]
  mistakes: [string, string]
  feel: string
  swaps: { easier?: string; harder?: string; busy?: string }
  /** The app only shows approved videos. */
  video?: { youtubeId: string; channel: string; seconds: number | null; vertical: boolean; approved: boolean }
}
