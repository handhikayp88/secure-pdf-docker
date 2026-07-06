// Middleware: Error Handler terpusat
// Menangkap semua error yang di-throw dari controller/service

function errorMiddleware(err, req, res, next) {
    const statusCode = err.statusCode || err.status || 500;

    console.error(`[ERROR] ${req.method} ${req.path} - ${statusCode} - ${err.message}`);
    if (process.env.NODE_ENV === "development") {
        console.error(err.stack);
    }

    res.status(statusCode).json({
        success:   false,
        error:     err.message || "Internal Server Error",
        code:      err.code    || "INTERNAL_ERROR",
        timestamp: new Date().toISOString(),
        ...(process.env.NODE_ENV === "development" ? { stack: err.stack } : {})
    });
}

module.exports = errorMiddleware;
