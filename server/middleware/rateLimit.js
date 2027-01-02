// Minimal in-memory fixed-window rate limiter (per IP + bucket).
// Plenty for a single-node deployment; swap for Redis if scaling out.
function rateLimit({ windowMs = 60000, max = 120, message = 'Too many requests — slow down a moment.' } = {}) {
  const hits = new Map();

  return function limiter(req, res, next) {
    const now = Date.now();
    const key = `${req.ip}:${req.baseUrl || ''}${req.path || ''}`;
    let bucket = hits.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      hits.set(key, bucket);
    }
    bucket.count += 1;

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - bucket.count)));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

    if (bucket.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ error: message });
    }
    // Opportunistic cleanup so the map can't grow unbounded.
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }
    return next();
  };
}

const apiLimiter = rateLimit({ windowMs: 60000, max: 300 });
const authLimiter = rateLimit({ windowMs: 60000, max: 30, message: 'Too many auth attempts — try again shortly.' });
const uploadLimiter = rateLimit({ windowMs: 60000, max: 60 });

module.exports = { rateLimit, apiLimiter, authLimiter, uploadLimiter };
