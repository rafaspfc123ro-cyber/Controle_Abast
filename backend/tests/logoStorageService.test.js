import test from 'node:test'
import assert from 'node:assert/strict'
import {
  detectImageType,
  saveBrandLogoFile,
  deleteBrandLogoFile,
  normalizeStoredLogoUrl,
} from '../src/services/logoStorageService.js'

test('detectImageType aceita PNG válido e rejeita texto disfarçado', () => {
  const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
  assert.deepEqual(detectImageType(pngBuffer, 'image/png'), { ext: 'png' })

  const fakeBuffer = Buffer.from('not an image at all')
  assert.equal(detectImageType(fakeBuffer, 'image/png'), null)
  assert.equal(detectImageType(pngBuffer, 'image/jpeg'), null)
})

test('normalizeStoredLogoUrl aceita apenas caminhos /uploads/logos/', () => {
  assert.equal(normalizeStoredLogoUrl('/uploads/logos/nike-123.png'), '/uploads/logos/nike-123.png')
  assert.equal(normalizeStoredLogoUrl('data:image/png;base64,abc'), null)
  assert.equal(normalizeStoredLogoUrl('https://evil.com/logo.png'), null)
  assert.equal(normalizeStoredLogoUrl(null), null)
})

test('saveBrandLogoFile grava e deleteBrandLogoFile remove arquivo no servidor', async () => {
  const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])
  const url = await saveBrandLogoFile('Marca Teste', { buffer: pngBuffer, mimetype: 'image/png' })
  assert.match(url, /^\/uploads\/logos\/marca-teste-\d+\.png$/)
  await deleteBrandLogoFile(url)
})
