// 404 handler for unmatched routes.
function notFound(req, res, next) {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

// Central error handler. Must keep the 4-argument signature for Express.
// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  const statusCode = error.statusCode || error.status || 500;

  if (process.env.NODE_ENV !== 'production') {
    console.error(error);
  }

  res.status(statusCode).json({
    success: false,
    message: error.message || 'Internal Server Error',
    ...(process.env.NODE_ENV !== 'production' ? { stack: error.stack } : {}),
  });
}

module.exports = { notFound, errorHandler };
module.exports.default = errorHandler;
