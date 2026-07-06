// Middleware: Request Logger
// Log setiap request dengan format: [API] METHOD path - status - duration

function loggerMiddleware(req, res, next) {
    const startTime = Date.now();

    // Override res.json untuk intercept response
    const originalJson = res.json.bind(res);
    res.json = function(body) {
        const duration = Date.now() - startTime;
        console.log(
            `[API] ${req.method.padEnd(6)} ${req.path.padEnd(40)} - ${res.statusCode} - ${duration}ms`
        );
        return originalJson(body);
    };

    // Juga intercept res.send untuk download endpoint
    const originalSend = res.send.bind(res);
    res.send = function(body) {
        if (res.getHeader("Content-Type")?.includes("octet-stream")) {
            const duration = Date.now() - startTime;
            console.log(
                `[API] ${req.method.padEnd(6)} ${req.path.padEnd(40)} - ${res.statusCode} [binary] - ${duration}ms`
            );
        }
        return originalSend(body);
    };

    next();
}

module.exports = loggerMiddleware;
