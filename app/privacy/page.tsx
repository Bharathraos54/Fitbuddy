import type { Metadata } from 'next'
import Screen, { HEADING } from '@/components/Screen'

export const metadata: Metadata = { title: 'Your privacy | FitBuddy' }

// Keep this true. If the app starts keeping or sharing something new, change this page first.
const SECTIONS: { title: string; points: string[] }[] = [
  {
    title: 'What we keep',
    points: [
      'Your name, email and a link to your profile picture, which Google gives us when you sign in. We never see your Google password. We only use the email, to know which account is yours.',
      'Your goal, schedule, age, starting level and, if you gave them, your height, weight and sex.',
      'Your plans, and the workouts and sets you log.',
      'What your plan must avoid for your health, such as “no knee exercises”, and when you agreed to that.',
    ],
  },
  {
    title: 'What we don’t keep',
    points: [
      'Your answers to the health questions. We use them once to work out what to avoid, then drop them.',
      'We don’t sell your information, show adverts or use advertising trackers.',
    ],
  },
  {
    title: 'Why we use it',
    points: [
      'To build a plan that suits you, suggest weights and show your progress.',
      'We also count things like how many people finish their first workout, to see whether FitBuddy helps.',
      'We only use your health answers if you agree. To withdraw that later, ask us to delete your account.',
    ],
  },
  {
    title: 'Who else is involved',
    points: [
      'Supabase stores the data and Vercel runs the app, both on our behalf.',
      'Google signs you in, so it knows you use FitBuddy. We don’t send it your plans, workouts or health answers.',
      'YouTube loads only when you tap to watch a video. Google then sees that you watched it.',
      'AI is switched off for now. If we turn it on, it will see your goal, schedule and a broad age group and size range. It will never see your health answers, sex, or exact age, height or weight.',
    ],
  },
  {
    title: 'Your choices',
    points: [
      'You can ask us to delete your account at any time. That removes everything above. Our providers’ backups and logs may hold copies for a short time.',
      'You can also ask for a copy of your information, or to correct it. For any of these, contact the person who invited you.',
      'In the UK, you can complain to the Information Commissioner’s Office at ico.org.uk.',
    ],
  },
]

export default function PrivacyPage() {
  return (
    <Screen>
      <main className="flex-1 space-y-6 pt-8 pb-10">
        <div>
          <h1 className={`${HEADING} text-2xl`}>Your privacy</h1>
          <p className="mt-1 text-sm text-muted">FitBuddy is being tested with a small group. Last updated 24 December 2026.</p>
        </div>
        {SECTIONS.map(s => (
          <section key={s.title}>
            <h2 className="mb-2 font-semibold">{s.title}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              {s.points.map(p => <li key={p}>{p}</li>)}
            </ul>
          </section>
        ))}
      </main>
    </Screen>
  )
}
