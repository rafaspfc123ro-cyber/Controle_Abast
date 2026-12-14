export function createRateLimiter({
  windowMs = 60_000,
  max = 60,
  message = 'Muitas requisições. Tente novamente em instantes.',
} = {}) {
  const hits = new Map()

  return function rateLimiter(req, res, next) {
    const key = req.ip || req.socket?.remoteAddress || 'unknown'
    const now = Date.now()
    const entry = hits.get(key)

    if (!entry || now > entry.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs })
      if (hits.size > 1000) {
        for (const [k, v] of hits.entries()) {
          if (now > v.resetAt) hits.delete(k)
        }
      }
      return next()
    }

    entry.count += 1
    if (entry.count > max) {
      return res.status(429).json({ message })
    }

    return next()
  }
}
