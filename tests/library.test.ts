import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { EXERCISES, getExercise } from '../lib/exercises/library.ts'
import { librarySeedSql, sql } from '../scripts/library-sql.ts'

// Only where no Short of a minute or less could be found. Look again before adding one.
const LONGER_VIDEOS = ['assisted-pull-up']
const LENGTH_NOT_CHECKED = ['reverse-lunge']
const NOT_A_SHORT = ['standing-calf-raise']

test('videos are YouTube Shorts of a minute or less, with named exceptions', () => {
  const videos = EXERCISES.filter(e => e.video)
  assert.deepEqual(videos.filter(e => (e.video!.seconds ?? 0) > 60).map(e => e.id), LONGER_VIDEOS)
  assert.deepEqual(videos.filter(e => e.video!.seconds === null).map(e => e.id), LENGTH_NOT_CHECKED)
  assert.deepEqual(videos.filter(e => !e.video!.vertical).map(e => e.id), NOT_A_SHORT)
})

test('ids, RepDB ids and videos are unique', () => {
  for (const key of [
    EXERCISES.map(e => e.id),
    EXERCISES.map(e => e.repdbId),
    EXERCISES.flatMap(e => e.video?.youtubeId ?? []),
  ]) {
    assert.equal(new Set(key).size, key.length)
  }
})

test('every exercise has sensible targets, weights and complete text', () => {
  for (const e of EXERCISES) {
    assert.ok(e.target.min > 0 && e.target.min <= e.target.max, e.id)
    assert.ok([e.why, e.feel, ...e.cues, ...e.mistakes].every(t => t.trim().length > 5), e.id)
    if (e.load.kind === 'weight') {
      assert.ok(e.load.startKg > 0 && e.load.startKg <= e.load.maxStartKg, e.id)
      assert.ok(e.load.stepKg > 0, e.id)
    }
    if (e.video) assert.match(e.video.youtubeId, /^[\w-]{11}$/, e.id)
  }
})

test('swaps exist, point the right way and give everyone an option', () => {
  for (const e of EXERCISES) {
    const { easier, harder, busy } = e.swaps
    assert.ok(easier || harder || busy, `${e.id} has no swap`)
    for (const id of [easier, harder, busy]) {
      if (!id) continue
      assert.notEqual(id, e.id)
      assert.ok(getExercise(id), `${e.id} swaps to missing ${id}`)
    }
    if (easier) assert.ok(getExercise(easier)!.level <= e.level, `${e.id} easier swap is harder`)
    if (harder) assert.ok(getExercise(harder)!.level >= e.level, `${e.id} harder swap is easier`)
    if (busy) {
      assert.notEqual(getExercise(busy)!.equipment, e.equipment, `${e.id} busy swap needs the same kit`)
    }
  }
})

test('SQL text is escaped', () => {
  assert.equal(sql("it's"), "'it''s'")
  assert.equal(sql(["a'b"]), "array['a''b']::text[]")
  assert.equal(sql([]), 'array[]::text[]')
})

test('the committed seed matches the library', async () => {
  const committed = await readFile('supabase/seed/exercises.sql', 'utf8')
  assert.equal(committed, librarySeedSql(EXERCISES), 'Run: npm run library:seed')
})
