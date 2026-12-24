import type { Exercise } from './types.ts'

// Every reason a plan may give for an exercise. The AI picks one by its key and never
// writes its own. `fits` stops it picking a reason that isn't true of that exercise.

/** Machines that hold you in place and guide the movement. Cable machines don't. */
const GUIDED = new Set([
  'leg-press', 'seated-leg-curl', 'lying-leg-curl', 'leg-extension', 'standing-calf-raise',
  'hip-abduction-machine', 'machine-chest-press', 'machine-shoulder-press', 'machine-row',
])

/** Small shoulder exercises. Arms and single-joint leg exercises count as smaller too. */
const SMALL_SHOULDERS = new Set(['lateral-raise', 'rear-delt-fly', 'face-pull'])

export const REASONS = {
  guided_machine: { text: 'The machine guides the movement, so it’s easier to do on your own.', fits: e => GUIDED.has(e.id) },
  first_timer: { text: 'It’s one of our first-timer exercises.', fits: e => e.level === 1 },
  add_weight: { text: 'You can add weight in small steps as you get stronger.', fits: e => e.load.kind === 'weight' },
  main_legs: { text: 'It’s a main leg exercise.', fits: e => e.pattern === 'squat' || e.pattern === 'lunge' },
  back_of_legs: {
    text: 'It covers your glutes or the back of your thighs.',
    fits: e => e.pattern === 'hinge' || e.id === 'seated-leg-curl' || e.id === 'lying-leg-curl',
  },
  pushing: { text: 'It covers your chest or shoulders.', fits: e => e.pattern === 'push' || e.pattern === 'overhead_push' },
  pulling: { text: 'It balances the pushing exercises in your plan.', fits: e => e.pattern === 'pull' },
  core: { text: 'It trains the muscles that keep your middle steady.', fits: e => e.pattern === 'core' },
  stamina: { text: 'Steady cardio builds your stamina.', fits: e => e.pattern === 'cardio' },
  smaller_muscles: {
    text: 'It’s a smaller exercise that adds to the bigger ones.',
    fits: e => e.pattern === 'arms' || e.pattern === 'leg_isolation' || SMALL_SHOULDERS.has(e.id),
  },
} satisfies Record<string, { text: string; fits: (e: Exercise) => boolean }>

export type ReasonKey = keyof typeof REASONS
export const REASON_KEYS = Object.keys(REASONS) as ReasonKey[]
export const isReason = (v: unknown): v is ReasonKey => typeof v === 'string' && Object.hasOwn(REASONS, v)
