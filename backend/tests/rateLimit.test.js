import test from 'node:test'
import assert from 'node:assert/strict'
import { createRateLimiter } from '../src/middlewares/rateLimit.js'

test('createRateLimiter permite até max requisições e retorna 429 ao exceder', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2, message: 'Limite atingido' })
  const req = { ip: '127.0.0.1' }
  let nextCalls = 0
  const next = () => {
    nextCalls += 1
  }

  let statusCode = 200
  let body = null
  const res = {
    status(code) {
      statusCode = code
      return this
    },
    json(payload) {
      body = payload
      return this
    },
  }

  limiter(req, res, next)
  limiter(req, res, next)
  assert.equal(nextCalls, 2)

  limiter(req, res, next)
  assert.equal(nextCalls, 2)
  assert.equal(statusCode, 429)
  assert.deepEqual(body, { message: 'Limite atingido' })
})
