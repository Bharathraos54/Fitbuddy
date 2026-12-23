# FitBuddy

Mobile-first workout, diet and goals tracker for gym beginners, with a personal 4-week starter plan.

**Stack:** Next.js (App Router) · TypeScript · Tailwind · Supabase (Postgres + Auth) · Claude API · Recharts

## Setup

1. Install Node.js 20+.
2. Install dependencies: `npm ci`
3. Create a Supabase project and run `supabase/schema.sql`, then the files in `supabase/migrations/` in order, in its SQL editor.
4. Copy `.env.example` to `.env.local` and fill in your Supabase URL and anon key. The Anthropic key is optional.
   Plans come from fixed rules. Set `AI_PLANS=on` to let Claude pick the exercises (costs about 3 cents a plan).
5. Start the dev server: `npm run dev`, then open http://localhost:3000.

## Scripts

- `npm run dev` — dev server
- `npm run build` — production build
- `npm run lint` — ESLint

## Credits

Exercise data by [RepDB (repdb.co)](https://repdb.co). It is not included in this repo; see [setup](docs/exercise-library-setup.md).
