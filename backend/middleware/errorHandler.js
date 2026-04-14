// Centralized error handler
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";

  // Prisma: Not Found
  if (err.name === "NotFoundError") {
    statusCode = 404;
    message = "Resource not found.";
  }

  // Prisma: Client initialization / database connection failure
  if (
    err.name === "PrismaClientInitializationError" ||
    /Can't reach database server/i.test(err.message || "") ||
    /database server/i.test(err.message || "")
  ) {
    statusCode = 503;
    message = "Database connection failed. Please check DATABASE_URL and confirm the Neon database is reachable.";
  }

  // Prisma: Unique constraint failure (Duplicate Key)
  if (err.code === "P2002") {
    statusCode = 400;
    message = `Duplicate value error on field(s): ${err.meta?.target}`;
  }

  // Prisma: Foreign Key Constraint Failure
  if (err.code === "P2003") {
    statusCode = 400;
    message = `Invalid relation (foreign key constraint failed).`;
  }

  // Prisma: Record not found in query (e.g. for update/delete)
  if (err.code === "P2025") {
    statusCode = 404;
    message = "Resource not found.";
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token.";
  }

  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Token has expired.";
  }

  if (process.env.NODE_ENV === "development") {
    console.error("❌ Error:", err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

// Async wrapper to avoid try/catch in every controller
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = { errorHandler, asyncHandler };
