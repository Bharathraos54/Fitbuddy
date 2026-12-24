import assert from 'node:assert/strict'
import { test } from 'node:test'
import { authMessage } from '../lib/auth-errors.ts'
import { readAuthLink } from '../lib/auth-link.ts'

const read = (query: string) => readAuthLink(new URLSearchParams(query))

test('a reset link leads to choosing a password, by token or by code', () => {
  const token = read('token_hash=abc&type=recovery')
  assert.deepEqual(token.proof, { kind: 'token', hash: 'abc', type: 'recovery' })
  assert.equal(token.success, '/reset-password')
  const code = read('code=xyz&next=/reset-password')
  assert.deepEqual(code.proof, { kind: 'code', code: 'xyz' })
  assert.equal(code.success, '/reset-password')
})

test('a confirmation link leads home, and a broken one to sign in', () => {
  assert.equal(read('token_hash=abc&type=signup').success, '/')
  assert.equal(read('error=access_denied').proof, null)
  assert.equal(read('error=access_denied').failure, '/login?problem=link')
  assert.equal(read('next=/reset-password&error=access_denied').failure, '/forgot-password?problem=link')
})

test('a link can never send someone to another site or page', () => {
  for (const next of ['https://evil.example', '//evil.example', '/account']) {
    assert.equal(read(`code=x&next=${encodeURIComponent(next)}`).success, '/')
  }
  assert.equal(read('token_hash=abc&type=email_change').proof, null)
})

test('sign-in problems are in plain words, and never the raw message', () => {
  assert.match(authMessage({ code: 'invalid_credentials', status: 400 }), /don’t match/)
  assert.match(authMessage({ name: 'AuthRetryableFetchError', status: 0 }), /connection/)
  assert.equal(authMessage({ code: 'unknown_new_code', status: 500 }), 'Something went wrong. Please try again.')
})

test('coming back from Google keeps an unsaved plan, and cancelling leads to sign in', () => {
  assert.equal(read('via=google&next=/onboarding&code=x').success, '/onboarding')
  assert.equal(read('via=google&next=/&code=x').success, '/')
  const cancelled = read('via=google&next=/onboarding&error=access_denied')
  assert.equal(cancelled.proof, null)
  assert.equal(cancelled.failure, '/login?problem=google')
})
