// config/db.js
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const logger = require('../utils/logger'); // Assuming logger is available

// Define the path to the SQLite database file
// The database file will be created in the 'database' directory
const DB_PATH = path.join(__dirname, '..', 'database', 'user-management.db');

// Connect to the database
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        logger.error('Failed to connect to the SQLite database.', { error: err.message });
        // Exit the application if the DB connection fails critically
        process.exit(1); 
    }
    logger.info(`Connected to the SQLite database at ${DB_PATH}.`);
    // Initialize the tables after successful connection
    initializeDatabase();
});

/**
 * Executes the necessary SQL statements to create tables and prefill data.
 */
function initializeDatabase() {
    // Enable foreign key constraints
    db.run('PRAGMA foreign_keys = ON;', (err) => {
        if (err) logger.error('Error enabling foreign keys.', { error: err.message });
    });

    // 1. Create Managers Table
    const createManagersTable = `
        CREATE TABLE IF NOT EXISTS managers (
            manager_id TEXT PRIMARY KEY, 
            is_active BOOLEAN NOT NULL DEFAULT 1
        );
    `;
    
    // 2. Create Users Table
    const createUsersTable = `
        CREATE TABLE IF NOT EXISTS users (
            user_id TEXT PRIMARY KEY,
            full_name TEXT NOT NULL,
            mob_num TEXT UNIQUE NOT NULL, 
            pan_num TEXT UNIQUE NOT NULL, 
            manager_id TEXT,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            is_active BOOLEAN NOT NULL DEFAULT 1,
            FOREIGN KEY (manager_id) REFERENCES managers(manager_id)
        );
    `;

    // 3. Pre-fill Managers Table with sample data for testing
    const sampleManagerId = '5a67b8c9-d0e1-4f23-g456-h789i0j1k2l3'; // Example UUID v4
    const prefillManagers = `
        INSERT OR IGNORE INTO managers (manager_id, is_active) VALUES (?, ?);
    `;

    db.serialize(() => {
        db.run(createManagersTable, (err) => {
            if (err) logger.error('Error creating managers table.', { error: err.message });
            else logger.info('Managers table checked/created.');
        });
        
        db.run(createUsersTable, (err) => {
            if (err) logger.error('Error creating users table.', { error: err.message });
            else logger.info('Users table checked/created.');
        });
        
        // Execute the sample data insertion
        db.run(prefillManagers, [sampleManagerId, 1], function(err) {
            if (err) {
                // Ignore unique constraint errors if the manager already exists
                if (!err.message.includes('UNIQUE constraint failed')) { 
                    logger.error('Error prefilling managers table.', { error: err.message });
                }
            } else if (this.changes > 0) {
                 logger.info(`Manager prefilled with ID: ${sampleManagerId}`);
            }
        });
    });
}

// 4. Helper function to check manager status (used in validation middleware)
// This abstracts the DB interaction
db.getManagerStatus = (managerId) => {
    return new Promise((resolve, reject) => {
        const sql = `SELECT is_active FROM managers WHERE manager_id = ?;`;
        db.get(sql, [managerId], (err, row) => {
            if (err) {
                reject(err);
            } else {
                // If row is undefined, manager not found (resolve with null)
                resolve(row || null); 
            }
        });
    });
};


module.exports = db;