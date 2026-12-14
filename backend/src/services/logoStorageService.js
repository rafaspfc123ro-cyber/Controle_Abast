import fs from 'node:fs/promises'
import path from 'node:path'
import multer from 'multer'
import { env } from '../config/env.js'

export const LOGO_PUBLIC_PREFIX = '/uploads/logos'

const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024

export const uploadLogoMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOGO_SIZE_BYTES },
}).single('logo')

export function detectImageType(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null
  }

  const mime = String(mimetype || '').toLowerCase()

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  if (isPng && mime === 'image/png') {
    return { ext: 'png' }
  }

  // JPEG: FF D8 FF
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  if (isJpeg && (mime === 'image/jpeg' || mime === 'image/jpg')) {
    return { ext: 'jpg' }
  }

  // WEBP: RIFF....WEBP
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  if (isWebp && mime === 'image/webp') {
    return { ext: 'webp' }
  }

  // GIF: GIF87a or GIF89a
  const header6 = buffer.subarray(0, 6).toString('ascii')
  const isGif = header6 === 'GIF87a' || header6 === 'GIF89a'
  if (isGif && mime === 'image/gif') {
    return { ext: 'gif' }
  }

  return null
}

function sanitizeBrandSlug(brandName) {
  const slug = String(brandName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'marca'
}

export async function saveBrandLogoFile(brandName, file) {
  if (!file || !file.buffer) {
    const err = new Error('Envie um arquivo de imagem válido para a logo (PNG, JPG, WEBP ou GIF).')
    err.status = 400
    throw err
  }

  const detected = detectImageType(file.buffer, file.mimetype)
  if (!detected) {
    const err = new Error('Formato de imagem inválido. Envie apenas PNG, JPG, WEBP ou GIF.')
    err.status = 400
    throw err
  }

  await fs.mkdir(env.logosDir, { recursive: true })

  const slug = sanitizeBrandSlug(brandName)
  const filename = `${slug}-${Date.now()}.${detected.ext}`
  const destPath = path.join(env.logosDir, filename)

  await fs.writeFile(destPath, file.buffer)

  return `${LOGO_PUBLIC_PREFIX}/${filename}`
}

export async function deleteBrandLogoFile(logoPath) {
  if (typeof logoPath !== 'string' || !logoPath.startsWith(`${LOGO_PUBLIC_PREFIX}/`)) {
    return
  }

  const filename = path.basename(logoPath)
  if (!filename || filename === '.' || filename === '..') {
    return
  }

  const fullPath = path.join(env.logosDir, filename)
  try {
    await fs.unlink(fullPath)
  } catch (err) {
    if (err?.code !== 'ENOENT') {
      throw err
    }
  }
}

export function normalizeStoredLogoUrl(value) {
  if (typeof value === 'string' && value.startsWith(`${LOGO_PUBLIC_PREFIX}/`)) {
    return value
  }
  return null
}
