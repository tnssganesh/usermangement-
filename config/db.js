// config/db.js
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const logger = require('../utils/logger');

// Define the path and the sample manager ID (Valid UUID v4)
const DB_PATH = path.join(__dirname, '..', 'database', 'user-management.db');
const sampleManagerId = '5a67b8c9-d0e1-4f23-8456-c789a0b1c2d3'; 

// Connect to the database
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) {
        logger.error('Failed to connect to the SQLite database.', { error: err.message });
        process.exit(1); 
    }
    logger.info(`Connected to the SQLite database at ${DB_PATH}.`);
    initializeDatabase();
});

// --- PROMISIFIED DATABASE WRAPPERS ---
const dbWrapper = {
    run: (sql, params = []) => new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) return reject(err);
            resolve({ id: this.lastID, changes: this.changes });
        });
    }),
    get: (sql, params = []) => new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) return reject(err);
            resolve(row);
        });
    }),
    all: (sql, params = []) => new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
        });
    }),
    
    // --- TRANSACTION METHODS ---
    beginTransaction: () => dbWrapper.run('BEGIN TRANSACTION'),
    commitTransaction: () => dbWrapper.run('COMMIT'),
    rollbackTransaction: () => dbWrapper.run('ROLLBACK'),
    
    // Used by validation middleware
    getManagerStatus: (managerId) => dbWrapper.get(
        'SELECT is_active FROM managers WHERE manager_id = ?',
        [managerId]
    ),
};

function initializeDatabase() {
    db.serialize(async () => {
        try {
            await dbWrapper.run('PRAGMA foreign_keys = ON;');
            
            // 1. Create Managers Table
            const createManagersTable = `
                CREATE TABLE IF NOT EXISTS managers (
                    manager_id TEXT PRIMARY KEY, 
                    is_active BOOLEAN NOT NULL DEFAULT 1
                );
            `;
            await dbWrapper.run(createManagersTable);
            logger.info('Managers table checked/created.');

            // 2. Create Users Table
            const createUsersTable = `
                CREATE TABLE IF NOT EXISTS users (
                    user_id TEXT NOT NULL,
                    full_name TEXT NOT NULL,
                    mob_num TEXT UNIQUE NOT NULL, 
                    pan_num TEXT UNIQUE NOT NULL, 
                    manager_id TEXT,
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL,
                    is_active BOOLEAN NOT NULL DEFAULT 1,
                    PRIMARY KEY (user_id, created_at),
                    FOREIGN KEY (manager_id) REFERENCES managers(manager_id)
                );
            `;
            // NOTE: Added composite primary key (user_id, created_at) to allow multiple entries per user for manager transfer history, while keeping user_id unique across active entries.
            await dbWrapper.run(createUsersTable);
            logger.info('Users table checked/created.');
            
            // 3. Pre-fill Manager
            const prefillManagers = `
                INSERT OR IGNORE INTO managers (manager_id, is_active) 
                VALUES (?, ?);
            `;
            const result = await dbWrapper.run(prefillManagers, [sampleManagerId, 1]);
            if (result.changes > 0) {
                 logger.info(`Manager prefilled with ID: ${sampleManagerId}`);
            }

        } catch (err) {
            logger.error(`Database initialization error: ${err.message}`, { stack: err.stack });
        }
    });
}

module.exports = dbWrapper;