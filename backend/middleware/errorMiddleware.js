const env = require('../config/env');

function notFoundHandler(_req, res) {
  return res.status(404).json({
    error: 'Route not found.'
  });
}

function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON request body.'
    });
  }

  const statusCode =
    Number.isInteger(err?.statusCode) && err.statusCode >= 400
      ? err.statusCode
      : 500;

  if (env.nodeEnv !== 'production') {
    console.error(`[API Error ${statusCode}]`, err?.message || err);
  } else if (statusCode >= 500) {
    console.error(`[API Error ${statusCode}] Internal server error`);
  }

  const message =
    statusCode >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error.'
      : err?.message || 'Internal server error.';

  const body = { error: message };

  if (typeof err?.imageDeleted === 'boolean') {
    body.imageDeleted = err.imageDeleted;
  }

  return res.status(statusCode).json(body);
}

module.exports = {
  notFoundHandler,
  errorHandler
};
