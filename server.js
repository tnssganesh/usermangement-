// server.js
const express = require('express');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const logger = require('./utils/logger');
const db = require('./config/db'); // Initialize DB connection and schema
const userRoutes = require('./routes/userRoutes');
const errorHandler = require('./middleware/errorHandler');

// Load environment variables from .env file
dotenv.config();

const app = express();

// --- Application Configuration ---
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// --- Middleware ---

// 1. Body Parser: Used to parse incoming JSON request bodies
app.use(bodyParser.json());

// 2. Missing Keys Check (Assignment Requirement): 
// Ensure that all POST requests include a non-empty body.
app.use((req, res, next) => {
    // Only check POST requests
    if (req.method === 'POST') {
        if (!req.body || Object.keys(req.body).length === 0) {
            logger.warn(`API called with empty body: ${req.originalUrl}`);
            // Check for missing required keys and return appropriate error messages [cite: 88, 89]
            return res.status(400).json({ 
                status: 'error', 
                message: 'Request body must not be empty. Missing required keys.'
            });
        }
    }
    next();
});

// 3. API Routes
// All endpoints (e.g., /create_user, /get_users) are defined in userRoutes
app.use('/', userRoutes);

// 4. Centralized Error Handling
// This middleware must be placed last
app.use(errorHandler);

// --- Server Startup ---
app.listen(PORT, () => {
    logger.info(`Server running in ${NODE_ENV} mode on port ${PORT}`);
    logger.info(`Access endpoints at: http://localhost:${PORT}`);
});