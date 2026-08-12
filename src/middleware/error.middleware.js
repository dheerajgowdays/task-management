/**
 * Custom application error with an HTTP status code attached.
 * Thrown from services/controllers for expected error cases
 * (validation, not found, etc.) and caught by errorHandler below.
 */
class AppError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

// 404 handler for routes that don't exist at all.
function notFoundHandler(req, res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Centralized error handler. Must be registered last, after all routes.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 ? 'Internal server error' : err.message;

  if (statusCode === 500) {
    // Log full details server-side; never leak internals to the client.
    console.error(err);
  }

  const body = { error: message };
  if (err.details) body.details = err.details;

  res.status(statusCode).json(body);
}

module.exports = { AppError, notFoundHandler, errorHandler };
