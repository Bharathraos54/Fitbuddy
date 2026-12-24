// Downloads RepDB's text and drawings for our exercises into /private (git-ignored),
// plus one SQL file to paste into Supabase. Needs no keys and touches no database.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { EXERCISES } from '../lib/exercises/library.ts'
import { librarySeedSql, repdbSeedSql, type RepdbRow } from './library-sql.ts'

const SOURCE = 'https://raw.githubusercontent.com/RepDB/exercise-dataset/main/'
const OUT = 'private/repdb'

type RepdbExercise = {
  id: string
  instructions_en?: string[]
  images?: { flat?: Record<string, string> }
}

async function download(path: string): Promise<Response> {
  const response = await fetch(SOURCE + path)
  if (!response.ok) throw new Error(`${path}: download failed (${response.status})`)
  return response
}

const data = (await (await download('exercises.json')).json()) as { exercises: RepdbExercise[] }
const byId = new Map(data.exercises.map(e => [e.id, e]))

await mkdir(`${OUT}/images`, { recursive: true })
await writeFile(`${OUT}/LICENSE-DATA.md`, await (await download('LICENSE-DATA.md')).text())

async function saveImage(path: string): Promise<string> {
  const name = path.match(/^images\/flat\/([a-z0-9-]+\.webp)$/)?.[1]
  if (!name) throw new Error(`Unexpected image path: ${path}`)
  const bytes = Buffer.from(await (await download(path)).arrayBuffer())
  if (bytes.toString('latin1', 8, 12) !== 'WEBP') throw new Error(`${path} is not a WebP image`)
  await writeFile(`${OUT}/images/${name}`, bytes)
  return name
}

const rows: RepdbRow[] = await Promise.all(
  EXERCISES.map(async exercise => {
    const source = byId.get(exercise.repdbId)
    const flat = source?.images?.flat
    const start = flat?.start ?? flat?.main
    if (!source?.instructions_en?.length || !start) {
      throw new Error(`RepDB has no complete record for ${exercise.repdbId}`)
    }
    return {
      exercise_id: exercise.id,
      repdb_id: source.id,
      steps: source.instructions_en,
      start_image: await saveImage(start),
      finish_image: flat?.peak ? await saveImage(flat.peak) : null,
    }
  })
)

const migration = await readFile('supabase/migrations/001_exercise_library.sql', 'utf8')
await writeFile(
  `${OUT}/run-in-supabase.sql`,
  [migration, librarySeedSql(EXERCISES), repdbSeedSql(rows)].join('\n')
)
console.log(`Saved ${rows.length} exercises to ${OUT}. Next steps: docs/exercise-library-setup.md`)
