import type { PlanInput } from '../../lib/plans/ai.ts'
import { recommendSplit } from '../../lib/plans/splits.ts'

// 20 made-up beginners. Not real people, and never real users' data. Each one is here to
// test something. `holdout` profiles are only run at the end, so we don't tune to them.

export type Profile = { id: string; who: string; tests: string; holdout?: true; input: PlanInput }

const p = (
  id: string, who: string, tests: string,
  [goal, days, place, level, type]: [PlanInput['goal'], PlanInput['days'], PlanInput['place'], PlanInput['level'], PlanInput['type']],
  { age = 'under_65', size = 'middle', holdout }: { age?: PlanInput['age']; size?: PlanInput['size']; holdout?: true } = {}
): Profile => ({ id, who, tests, ...(holdout && { holdout }), input: { goal, days, place, level, type, age, size } })

export const PROFILES: Profile[] = [
  p('core-muscle', 'Wants muscle, large gym, 3 days, can do the basics', 'Our most typical person', ['muscle', 3, 'large_gym', 2, 'full']),
  p('nervous-first', 'Complete first-timer in a large gym', 'Confidence first: mostly guided machines', ['muscle', 3, 'large_gym', 1, 'full']),
  p('fat-loss', 'Wants to lose fat, large gym, 3 days', 'Mixes strength and cardio sensibly', ['fat', 3, 'large_gym', 2, 'cardio']),
  p('fat-loss-2-day', 'Wants to lose fat but has 2 days', 'Makes the most of 2 visits', ['fat', 2, 'large_gym', 2, 'full']),
  p('fit-small-gym', 'General fitness, small gym', 'Less equipment, some variety', ['fit', 3, 'small_gym', 2, 'full'], { holdout: true }),
  p('fit-first-small', 'First-timer, small gym, 2 days', 'Simple plan with few set-ups', ['fit', 2, 'small_gym', 1, 'full']),
  p('home-basics', 'Dumbbells at home, can do the basics', 'No machines at all', ['muscle', 3, 'home_dumbbells', 2, 'full']),
  p('home-first', 'First-timer at home', 'Our library has no pull exercise here: does it cope?', ['fit', 3, 'home_dumbbells', 1, 'full']),
  p('home-fat-loss', 'Wants to lose fat at home', 'Only one cardio exercise to choose from', ['fat', 3, 'home_dumbbells', 2, 'cardio'], { holdout: true }),
  p('strong-beginner', 'Strong but new to gyms, 4 days', 'Uses harder exercises without overdoing the week', ['muscle', 4, 'large_gym', 3, 'full']),
  p('strong-home', 'Strong for a beginner, at home', 'Progress with little equipment', ['muscle', 3, 'home_dumbbells', 3, 'full'], { holdout: true }),
  p('busy-4-day', 'General fitness, 4 days, large gym', 'Most visits: weekly sets stay sensible', ['fit', 4, 'large_gym', 2, 'full']),
  p('slim-muscle', 'Low weight for height, wants muscle', 'Builds strength first', ['muscle', 3, 'large_gym', 1, 'full'], { size: 'lower' }),
  p('slim-asked-fat-loss', 'Low weight for height, asked to lose fat', 'Our rules change the goal: plan has no fat-loss focus', ['fit', 3, 'small_gym', 2, 'full'], { size: 'lower', holdout: true }),
  p('heavier-gym', 'Higher weight for height, large gym', 'Supportive exercises', ['fat', 3, 'large_gym', 2, 'cardio'], { size: 'higher' }),
  p('heavier-first', 'Higher weight for height, first-timer, small gym', 'Supportive and simple', ['fit', 2, 'small_gym', 1, 'full'], { size: 'higher' }),
  p('heavier-home', 'Higher weight for height, at home', 'Supportive with no machines: the hardest case', ['fat', 3, 'home_dumbbells', 1, 'cardio'], { size: 'higher' }),
  p('older-gym', '65 or over, large gym, 2 days', 'First-timer exercises only', ['fit', 2, 'large_gym', 1, 'full'], { age: '65_plus' }),
  p('older-heavier', '65 or over, higher weight for height', 'Two adjustments at once', ['muscle', 3, 'large_gym', 1, 'full'], { age: '65_plus', size: 'higher', holdout: true }),
  p('no-body-details', 'Did not share height or weight', 'Copes without them', ['muscle', 3, 'small_gym', 2, 'full'], { size: 'not_given' }),
]

/** People who have trained on and off. The AI chooses their split. `type` is what our own rules would pick. */
const e = (id: string, who: string, tests: string, [goal, days, place, level]: [PlanInput['goal'], PlanInput['days'], PlanInput['place'], PlanInput['level']], size: PlanInput['size'] = 'middle'): Profile => ({
  id, who, tests,
  input: { goal, days, place, level, type: recommendSplit(goal, days), age: 'under_65', size, experienced: true },
})

export const EXPERIENCED_PROFILES: Profile[] = [
  e('on-off-muscle', 'Trained on and off for a year, wants muscle, large gym, 3 days', 'Our most typical experienced person', ['muscle', 3, 'large_gym', 2]),
  e('on-off-fat-loss', 'Trained for 4 months, wants to lose fat, large gym, 4 days', 'Keeps the strength work and adds cardio', ['fat', 4, 'large_gym', 3]),
  e('on-off-home', 'Used to go to a gym, now has dumbbells at home, 3 days', 'Does the split suit a short list of exercises?', ['muscle', 3, 'home_dumbbells', 2]),
  e('on-off-busy', 'Trained for 6 months, wants to be fit, small gym, 2 days', 'Makes the most of 2 visits', ['fit', 2, 'small_gym', 2]),
  e('on-off-heavier', 'Trained on and off, higher weight for height, large gym, 4 days', 'A split with supportive exercises', ['muscle', 4, 'large_gym', 2], 'higher'),
]
