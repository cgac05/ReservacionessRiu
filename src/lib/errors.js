class AppError extends Error {
  constructor(message, status = 500, code = 'INTERNAL_ERROR', options = {}) {
    super(message, options);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    if (options.details !== undefined) this.details = options.details;
  }
}

module.exports = { AppError };
