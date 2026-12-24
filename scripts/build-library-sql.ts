import { mkdir, writeFile } from 'node:fs/promises'
import { EXERCISES } from '../lib/exercises/library.ts'
import { librarySeedSql } from './library-sql.ts'

await mkdir('supabase/seed', { recursive: true })
await writeFile('supabase/seed/exercises.sql', librarySeedSql(EXERCISES))
console.log(`Wrote ${EXERCISES.length} exercises to supabase/seed/exercises.sql`)
