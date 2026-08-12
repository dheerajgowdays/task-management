/**
 * Builds an Express middleware that validates a given request part
 * (body | params | query) against a Zod schema.
 * On success, the parsed/transformed value replaces req[part].
 * On failure, it forwards a 400 AppError to the error middleware.
 */
const { AppError } = require('./error.middleware');

function validate(schema, part = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[part]);

    if (!result.success) {
      const messages = result.error.errors.map((e) => e.message);
      return next(new AppError(400, 'Validation failed', messages));
    }

    req[part] = result.data;
    next();
  };
}

module.exports = validate;
