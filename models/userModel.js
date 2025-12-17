// models/userModel.js
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db'); 
const logger = require('../utils/logger');

class UserModel {

    static async create(userData) {
        const user_id = uuidv4();
        const now = new Date().toISOString();
        
        const sql = `
            INSERT INTO users (user_id, full_name, mob_num, pan_num, manager_id, created_at, updated_at, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, 1)
        `;
        const params = [
    user_id, 
    userData.full_name, 
    userData.mob_num, // Changed from cleaned_mob_num
    userData.pan_num, // Changed from formatted_pan_num
    userData.manager_id, 
    now, 
    now
];

        try {
            await db.run(sql, params);
            logger.info(`User created successfully: ${user_id}`);
            return { user_id: user_id };

        } catch (error) {
            // CRITICAL FIX: Handle unique constraint errors (409 Conflict)
            if (error.message.includes('UNIQUE constraint failed')) {
                const field = error.message.includes('mob_num') ? 'Mobile Number' : 'PAN Number';
                const clientError = new Error(`${field} already exists. Cannot create duplicate user.`);
                clientError.status = 409; 
                throw clientError;
            }
            logger.error(`Database error during user creation: ${error.message}`, { error, userData });
            throw new Error('Internal Database Error.');
        }
    }

    static async find(filters) {
        let sql = 'SELECT user_id, full_name, mob_num, pan_num, manager_id, created_at, updated_at FROM users WHERE is_active = 1';
        const params = [];
        
        // Build WHERE clauses based on provided filters
        if (filters.user_id) { 
            sql += ' AND user_id = ?';
            params.push(filters.user_id);
        } else if (filters.mob_num) {
            // Assuming mob_num filter is already cleaned in middleware if necessary, but 
            // the validation layer should handle cleaning for the create/update process.
            sql += ' AND mob_num = ?';
            params.push(filters.mob_num);
        } else if (filters.manager_id) { 
            sql += ' AND manager_id = ?';
            params.push(filters.manager_id);
        }

        sql += ' ORDER BY created_at DESC';

        try {
            const results = await db.all(sql, params);
            return results; 
        } catch (error) {
            logger.error(`Database error during user retrieval: ${error.message}`, { filters, error });
            throw new Error('Database retrieval failed.');
        }
    }

    static async delete(data) {
        const key = data.user_id ? 'user_id' : 'mob_num';
        const value = data.user_id || data.mob_num;
        
        // IMPORTANT: We need to find the active record based on the unique mob_num/user_id combo
        const checkSql = `SELECT user_id FROM users WHERE ${key} = ? AND is_active = 1`;
        
        try {
            const user = await db.get(checkSql, [value]);

            if (!user) {
                return false; 
            }

            // Perform the logical/soft delete by setting is_active = 0
            // Although the assignment says 'deleting users', using soft delete for integrity
            const deleteSql = `UPDATE users SET is_active = 0, updated_at = ? WHERE user_id = ? AND is_active = 1`; 
            const now = new Date().toISOString();
            const result = await db.run(deleteSql, [now, user.user_id]);
            
            logger.info(`User successfully soft-deleted: ${user.user_id}`);
            return result.changes > 0;

        } catch (error) {
            logger.error(`Database error during user deletion: ${error.message}`, { key: key, value: value, error });
            throw new Error('Database deletion failed.');
        }
    }

    // CRITICAL FIX: Implement Update Logic with Transaction
    static async update(userIds, updateData, cleanedMobile, formattedPan) {
        const updateFields = { updated_at: new Date().toISOString() };
        
        if (cleanedMobile) updateFields.mob_num = cleanedMobile;
        if (formattedPan) updateFields.pan_num = formattedPan;
        for (const [key, val] of Object.entries(updateData)) {
            if (key !== 'mob_num' && key !== 'pan_num') {
                updateFields[key] = val;
            }
        }
        
        const isManagerUpdate = Object.prototype.hasOwnProperty.call(updateFields, 'manager_id');
        const updatedUserIds = [];

        await db.beginTransaction(); // <-- START TRANSACTION
        try {
            for (const userId of userIds) {
                const currentRecord = await db.get('SELECT * FROM users WHERE user_id = ? AND is_active = 1', [userId]);

                if (!currentRecord) {
                    logger.warn(`Update skipped: User ID ${userId} not found or is inactive.`);
                    continue; 
                }

                if (isManagerUpdate && currentRecord.manager_id !== updateFields.manager_id) {
                    // Manager Transfer Logic: Archive old entry and insert new one
                    
                    // 1. Mark old active entry as inactive
                    await db.run('UPDATE users SET is_active = 0, updated_at = ? WHERE user_id = ? AND is_active = 1', [updateFields.updated_at, userId]);
                    
                    // 2. Create new active entry (history record)
                    const newEntry = {
                        ...currentRecord, 
                        ...updateFields, 
                        created_at: updateFields.updated_at, // Use updated_at as new created_at for history
                        updated_at: updateFields.updated_at,
                        is_active: 1, 
                    };

                    const insertSql = `
                        INSERT INTO users (user_id, full_name, mob_num, pan_num, manager_id, created_at, updated_at, is_active)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    `;
                    const insertParams = [
                        newEntry.user_id, newEntry.full_name, newEntry.mob_num, newEntry.pan_num,
                        newEntry.manager_id, newEntry.created_at, newEntry.updated_at, newEntry.is_active
                    ];
                    await db.run(insertSql, insertParams);

                } else {
                    // Standard Update: Modify the existing active entry
                    const setClauses = [];
                    const params = [];
                    for (const [key, val] of Object.entries(updateFields)) {
                        setClauses.push(`${key} = ?`);
                        params.push(val);
                    }
                    
                    if (setClauses.length > 0) {
                        const sql = `UPDATE users SET ${setClauses.join(', ')} WHERE user_id = ? AND is_active = 1`;
                        params.push(userId);
                        await db.run(sql, params);
                    }
                }

                updatedUserIds.push(userId);
            }

            await db.commitTransaction(); // <-- COMMIT
            logger.info(`Transaction successful. Updated ${updatedUserIds.length} users.`);
            return updatedUserIds;

        } catch (error) {
            await db.rollbackTransaction(); // <-- ROLLBACK
            logger.error(`Transaction failed during user update: ${error.message}`, { userIds, updateData, error });
            
            // Handle unique constraint errors during update
            if (error.message.includes('SQLITE_CONSTRAINT: UNIQUE')) {
                const field = error.message.includes('mob_num') ? 'Mobile Number' : 'PAN Number';
                const clientError = new Error(`Update failed: ${field} already exists for another active user.`);
                clientError.status = 409; 
                throw clientError;
            }
            if (error.status) throw error; // Re-throw client error from validation/manager check
            throw new Error('Internal Database Update Error.');
        }
    }
}

module.exports = UserModel;