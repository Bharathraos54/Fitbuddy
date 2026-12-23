import { Inter, Space_Grotesk } from 'next/font/google'

const inter = Inter({ subsets: ['latin'] })
const heading = Space_Grotesk({ subsets: ['latin'], variable: '--font-heading' })

/** The light, phone-width page used by onboarding and the plan. */
export default function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${inter.className} ${heading.variable} min-h-dvh bg-paper text-ink`}>
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5">{children}</div>
    </div>
  )
}

export const HEADING = 'font-[family-name:var(--font-heading)] font-bold tracking-tight outline-none'
export const PRIMARY_BUTTON =
  'block min-h-13 w-full rounded-2xl bg-ink px-5 py-3.5 text-center font-semibold text-white disabled:opacity-40 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-600'
export const TEXT_BUTTON =
  'min-h-11 w-full text-center text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-3 focus-visible:outline-blue-600'
