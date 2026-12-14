import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildRegistroPayload,
  isFutureDateBr,
  validateRegistro,
} from '../src/routes/registros.routes.js'

const basePayload = {
  tipo: 'Abastecimento',
  dataHora: '01/01/2025 10:00',
  cracha: '3014716',
  marca: 'NIKE',
  celula: 'CELULA 01',
  processo: 'COLAGEM',
  produto: 'Adesivo PU',
  qtd: 5,
}

test('validateRegistro aceita payload válido e normaliza em buildRegistroPayload', () => {
  const payload = buildRegistroPayload(basePayload)
  assert.equal(validateRegistro(payload), null)
  assert.equal(payload.processo, 'COLAGEM')
})

test('validateRegistro rejeita quantidade fora dos limites [0.001, 10000]', () => {
  assert.ok(validateRegistro(buildRegistroPayload({ ...basePayload, qtd: 0 })))
  assert.ok(validateRegistro(buildRegistroPayload({ ...basePayload, qtd: 10001 })))
  assert.equal(validateRegistro(buildRegistroPayload({ ...basePayload, qtd: 0.001 })), null)
  assert.equal(validateRegistro(buildRegistroPayload({ ...basePayload, qtd: 10000 })), null)
})

test('validateRegistro rejeita marca ausente, crachá inválido e data futura', () => {
  assert.ok(validateRegistro(buildRegistroPayload({ ...basePayload, marca: '' })))
  assert.ok(validateRegistro(buildRegistroPayload({ ...basePayload, cracha: 'a' })))
  assert.equal(isFutureDateBr('01/01/2099 10:00'), true)
  assert.ok(
    validateRegistro(buildRegistroPayload({ ...basePayload, dataHora: '01/01/2099 10:00' })),
  )
})
