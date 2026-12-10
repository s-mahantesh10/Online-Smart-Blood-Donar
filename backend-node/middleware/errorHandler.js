function errorHandler(err, req, res, _next) {
  const status = err.statusCode || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (status >= 500) {
    console.error('[ErrorHandler]', err);
  }

  res.status(status).json({ error: message });
}

module.exports = errorHandler;
