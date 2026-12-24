function securityHeaders(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  // Prevent browsers and shared proxies from caching authenticated API data or OCR text
  res.setHeader('Cache-Control', 'no-store');
  next();
}

module.exports = { securityHeaders };
