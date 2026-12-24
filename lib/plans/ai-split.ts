import { EXERCISES, getExercise } from '../exercises/library.ts'
import { REASON_KEYS, REASONS, type ReasonKey } from '../exercises/reasons.ts'
import { checkPlan, type PlannedExercise } from '../safety/plan-rules.ts'
import { AGE_TEXT, contextOf, explain, GOAL_TEXT, listExercises, PLACE_TEXT, SIZE_TEXT, strictObject, type PlanInput, type ReadPlan } from './ai-shared.ts'
import { isObject, oneOf } from './answers.ts'
import { prescribe, SPLIT_TYPES, type SplitType } from './engine.ts'
import {
  checkSplit, FOCUS, FOCUS_KEYS, repeatSplit, SPLIT_RULES, SPLIT_WEEKS, splitExercises, splitsFor,
  type FocusKey, type Muscle, type SplitPerson,
} from './splits.ts'

// The AI's instructions for people who have trained before. It chooses one of our splits
// and writes one week of it. The steps up, the calendar and the weights come from our rules.

/** "It's one of our first-timer exercises" is no reason for someone who has trained for months. */
const SPLIT_REASONS = REASON_KEYS.filter(k => k !== 'first_timer')

export const personOf = (input: Pick<PlanInput, 'goal' | 'size'>): SplitPerson => ({
  supported: input.size === 'higher',
  fatLoss: input.goal === 'fat',
})

const { exercises, minutes, sets, leastWeekly, mostWeekly, cardioVisits } = SPLIT_RULES
const limits = (Object.entries(mostWeekly) as [Muscle, number][]).filter(([m]) => m !== 'cardio').map(([m, n]) => `${m} ${n}`).join(', ')

export const SPLIT_SYSTEM_PROMPT = `You design a training week for someone who has been to the gym on and off for a few months to a year. They know the main exercises and roughly what a session looks like. They have not trained regularly, so they have not made the progress they could have. They want a proper plan to stick to, and to see themselves improve over 4 weeks.

You get one person's details, the splits that fit their days, and the exercises that suit them. Choose the best split for them, then write each of its sessions: the exercises in order, the sets and rep range for each, and the reason you chose it.

The same week repeats for 4 weeks. Our app builds it up: week 1 is lighter to ease them back in, week 2 is what you write, and weeks 3 and 4 add a set to the first two big exercises of each session. It also adds weight when their logged sets show they are ready. Don't plan for either.

## Choose the split

Weigh the person's goal, days, place and list of exercises:

- Can their list fill it? A split needs enough different exercises for every session. With only dumbbells at home there are few back exercises, so a session built around the back can become repetitive.
- How often does each muscle get trained? Twice a week suits most goals. Once a week works when that session has enough sets for the muscle.
- What if they miss a day? This person has struggled to be regular. Our app never skips a session: the plan waits for them. But a muscle with one day a week waits longer than one with two.
- Will they want to come back? A session with a clear focus, such as push or legs, can be more motivating than a general one, especially for building muscle.

There is often more than one good answer. Pick the one you would defend to this person.

## Write the sessions

1. Plan the week as a whole before the sessions. Decide how many sets each muscle needs, then share them out.
2. Lead each session with one or two big exercises, ones that use several muscles and where weight can be added. These are where progress will show most, so choose ones they can keep doing for 4 weeks.
3. Then fill what the big exercises miss, such as the sides and back of the shoulders, or the back of the thighs. Two exercises for one muscle should train it differently, for example a row and a pulldown.
4. Keep pushing and pulling close to even across the week, and don't let the legs fall behind the upper body.
5. When a muscle is trained on two days, use a different exercise on each day where the list allows.
6. They can handle free weights, so don't default to machines. Mix both. Avoid exercises that would be too easy for them.

Match the goal. To build muscle, put more sets into the big muscle groups. To lose fat, keep the strength work, because it protects muscle, and end sessions with cardio. For general fitness, spread the work evenly and include core.

## Rules every plan must pass

Code checks these and rejects a plan that breaks any of them.

- Return exactly the sessions listed for the split you chose.
- Use only exercises from the person's list, by id, at most once in a session.
- ${exercises.min} to ${exercises.max} exercises a session, counting cardio.
- Each session must train the muscles it "needs" and may add those it "may have". Nothing else, except cardio for fat loss.
- ${sets.min} or ${sets.max} sets for each strength or core exercise. Give the big exercises ${sets.max}.
- Keep the rep or second range inside the range shown for that exercise.
- Order: bigger exercises, then those marked "smaller exercise" and arms, then core, then cardio.
- At least ${leastWeekly.legs} sets a week each for legs, for push (chest and shoulders) and for pull (back and rear shoulders).
- At most this many sets a week, counting the extra sets in weeks 3 and 4: ${limits}. For example, 2 big front-thigh exercises written as 3 sets become 4 each.
- Cardio only when the goal is to lose fat: one cardio exercise, 1 set, in minutes, last in at least ${cardioVisits} sessions.
- A session takes ${minutes.min} to ${minutes.max} minutes, including the extra sets.
- Pick a reason that is true of that exercise.
- If the person needs supportive exercises, use one marked "holds up own body weight" only when nothing else on the list trains that muscle.

To estimate a session: 5 minutes to warm up, then for each exercise 1 minute to set up plus 2.2 minutes a set (2.7 if it is done on each side). Cardio takes its longest time plus 1. Remember the 2 extra sets.

## Reasons

${SPLIT_REASONS.map(k => `- ${k}: ${REASONS[k].text}`).join('\n')}`

const ABILITY: Record<PlanInput['level'], string> = {
  1: 'first-timer',
  2: 'can do the basics',
  3: 'strong: did well on push-ups, squats and plank',
}
const SPLIT_NAMES: Record<SplitType, string> = {
  full_split: 'full body every visit',
  upper_lower: 'upper / lower',
  push_pull_legs: 'push / pull / legs',
  muscle_pairs: 'muscle pairs',
}
const BACK_TO_BACK = 'The last two sessions are on back-to-back days. The others have a rest day between them.'

export function splitUserPrompt(input: PlanInput): string {
  const { days } = input
  const describeFocus = (key: FocusKey) => {
    const { needs, may } = FOCUS[key]
    return `  - ${key}: needs ${needs.map(g => g.join(' or ')).join(', ')}; may have ${may.join(', ')}`
  }
  return `<person>
Goal: ${GOAL_TEXT[input.goal]}
Ability: ${ABILITY[input.level]}
Trains at: ${PLACE_TEXT[input.place]}
Days a week: ${days}. ${days === 4 ? BACK_TO_BACK : 'There is always a rest day between sessions.'}
Age: ${AGE_TEXT[input.age]}
Size: ${SIZE_TEXT[input.size]}
</person>

<splits>
${splitsFor(days).map(t => `- ${t} (${SPLIT_NAMES[t]})\n${SPLIT_WEEKS[days][t]!.map(describeFocus).join('\n')}`).join('\n')}
</splits>

<exercises>
${listExercises(splitExercises(contextOf(input)).filter(e => input.goal === 'fat' || e.pattern !== 'cardio'))}
</exercises>`
}

/** The same for everyone: the API stores schemas apart from messages. The checks do the rest. */
export function splitSchema() {
  return strictObject({
    split: { type: 'string', enum: SPLIT_TYPES },
    sessions: {
      type: 'array',
      items: strictObject({
        focus: { type: 'string', enum: FOCUS_KEYS },
        exercises: {
          type: 'array',
          items: strictObject({
            exerciseId: { type: 'string', enum: EXERCISES.map(e => e.id) },
            sets: { type: 'integer' },
            min: { type: 'integer' },
            max: { type: 'integer' },
            reason: { type: 'string', enum: SPLIT_REASONS },
          }),
        },
      }),
    },
  })
}

export function readSplit(text: string, input: PlanInput): ReadPlan {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, problems: ['The answer was not valid JSON.'] }
  }
  if (!isObject(raw) || !Array.isArray(raw.sessions)) return { ok: false, problems: ['There are no sessions.'] }
  const { split } = raw
  if (!oneOf(SPLIT_TYPES, split)) return { ok: false, problems: ['The split is not one of ours.'] }
  const expected = SPLIT_WEEKS[input.days][split]
  if (!expected) return { ok: false, problems: [`${split} does not fit ${input.days} days a week.`] }

  const problems: string[] = []
  const sessions: Record<string, unknown>[] = raw.sessions.filter(isObject)
  if (sessions.length !== expected.length) problems.push(`${split} has exactly these sessions: ${expected.join(', ')}.`)

  const week = expected.map(focus => {
    const { name } = FOCUS[focus]
    const items = sessions.find(s => s.focus === focus)?.exercises
    if (!Array.isArray(items)) {
      problems.push(`${name}: missing.`)
      return { focus, items: [] }
    }
    return {
      focus,
      items: items.flatMap((item: unknown): PlannedExercise[] => {
        const e = isObject(item) && typeof item.exerciseId === 'string' ? getExercise(item.exerciseId) : undefined
        if (!isObject(item) || !e) {
          problems.push(`${name}: uses an exercise that is not on the list.`)
          return []
        }
        const { sets: n } = item
        const right = e.measure === 'minutes' ? n === 1 : n === sets.min || n === sets.max
        if (!right) problems.push(`${name}, ${e.id}: write ${e.measure === 'minutes' ? '1 set' : `${sets.min} or ${sets.max} sets`}.`)
        if (!oneOf(SPLIT_REASONS, item.reason)) problems.push(`${name}, ${e.id}: needs a reason from the list.`)
        return [{
          ...prescribe(e, split, false, 1), // For the starting weight, which is ours to set.
          sets: n as number,
          // Types are claims until checkPlan has seen them.
          target: { min: item.min as number, max: item.max as number },
          reason: item.reason as ReasonKey,
        }]
      }),
    }
  })
  if (problems.length) return { ok: false, problems: [...new Set(problems)] }

  const ctx = contextOf(input)
  const plan = repeatSplit(week)
  const checked = checkPlan(plan, ctx)
  if (!checked.ok) return { ok: false, problems: explain(checked.problems, plan) }
  const quality = checkSplit(checked.plan, ctx, split, personOf(input))
  return quality.length ? { ok: false, problems: explain(quality, plan) } : { ok: true, type: split, plan: checked.plan }
}
