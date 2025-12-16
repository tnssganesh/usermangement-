// middleware/errorHandler.js
const logger = require('../utils/logger');

/**
 * Centralized error handling middleware.
 * Ensures robust error handling for all endpoints. [cite: 83]
 */
const errorHandler = (err, req, res, next) => {
    // Determine the status code and message
    let status = err.status || 500;
    let message = err.message || 'An unexpected internal server error occurred.';

    // Log the error for debugging purposes [cite: 85]
    // Use logger.error to include stack trace for 500 errors
    if (status === 500) {
        logger.error(`Internal Server Error on ${req.method} ${req.originalUrl}: ${message}`, { 
            stack: err.stack,
            body: req.body 
        });
    } else {
        logger.warn(`Client Error on ${req.method} ${req.originalUrl}: ${message}`, { 
            error: err.name,
            body: req.body 
        });
    }

    // Send the structured error response
    res.status(status).json({
        status: 'error',
        message: message,
        // Optionally, include the error name if it's not a 500 error
        errorName: status !== 500 ? err.name : undefined
    });
};

module.exports = errorHandler;