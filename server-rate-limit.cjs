'use strict';

function createRateLimiter({ windowMs, max, maxKeys = 5000, message = 'Demasiadas solicitudes. Intenta de nuevo más tarde.' } = {}) {
  if (!Number.isFinite(windowMs) || windowMs <= 0) throw new TypeError('windowMs debe ser positivo.');
  if (!Number.isInteger(max) || max <= 0) throw new TypeError('max debe ser un entero positivo.');

  const buckets = new Map();
  let lastSweep = 0;

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 128);
    let bucket = buckets.get(key);

    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    if (bucket.count > max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ error: message, retryAfter });
    }

    // Limpieza amortizada para evitar que el mapa crezca sin límite.
    if (now - lastSweep >= Math.min(windowMs, 60_000) || buckets.size > maxKeys) {
      for (const [bucketKey, value] of buckets) {
        if (now >= value.resetAt || buckets.size > maxKeys) buckets.delete(bucketKey);
      }
      lastSweep = now;
    }

    return next();
  };
}

module.exports = { createRateLimiter };
