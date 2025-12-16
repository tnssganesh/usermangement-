// utils/logger.js
const { createLogger, format, transports } = require('winston');
const { combine, timestamp, printf, colorize, align } = format;

// Define the custom format for logs
const logFormat = printf(({ level, message, timestamp, stack }) => {
    // Include stack trace for error logs
    if (stack) {
        return `${timestamp} ${level}: ${message}\n${stack}`;
    }
    return `${timestamp} ${level}: ${message}`;
});

const logger = createLogger({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        // Use a simple JSON format for file logs (better for processing)
        format.json()
    ),
    transports: [
        // Log to a file for persistent storage
        new transports.File({ filename: 'logs/error.log', level: 'error' }),
        new transports.File({ filename: 'logs/combined.log' }),
    ],
});

// If we're not in production, log to the console with colorized output
if (process.env.NODE_ENV !== 'production') {
    logger.add(new transports.Console({
        format: combine(
            colorize({ all: true }), // Colorize the output
            align(), // Align log parts
            logFormat // Use the custom format
        ),
    }));
}

// Example logging usage:
// logger.info('API call received', { endpoint: '/create_user', payload: data });
// logger.error('Validation failed', { error: 'Invalid mobile number' });

module.exports = logger;