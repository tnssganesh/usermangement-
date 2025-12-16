// models/userModel.js
const { v4: uuidv4 } = require('uuid');
const db = require('../config/db'); // Placeholder for actual SQLite connection
const logger = require('../utils/logger');

// --- Helper for Mock Data (Replace with real DB functions) ---
const users = []; 
const managers = [{ manager_id: 'manager-uuid-1', is_active: true }]; // Sample manager data

// Mock function to check manager status (used in validation, but defined here for completeness)
db.getManagerStatus = async (managerId) => {
    // Replace with a real DB query: SELECT is_active FROM managers WHERE manager_id = ?
    return managers.find(m => m.manager_id === managerId);
};
// -----------------------------------------------------------

class UserModel {

    /**
     * Creates a new user record in the database.
     */
    static async create(userData) {
        const user = {
            user_id: uuidv4(),
            full_name: userData.full_name,
            mob_num: userData.cleaned_mob_num, // Use the cleaned number
            pan_num: userData.formatted_pan_num, // Use the formatted PAN
            manager_id: userData.manager_id,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            is_active: true, // [cite: 26]
        };

        try {
            // Placeholder: Replace with actual DB INSERT statement
            // e.g., await db.run('INSERT INTO users (...) VALUES (...)', [...values]);
            users.push(user);
            logger.info(`User created successfully: ${user.user_id}`);
            return { user_id: user.user_id };

        } catch (error) {
            logger.error(`Database error during user creation: ${error.message}`, { user: user });
            throw new Error('Database insertion failed.');
        }
    }

    /**
     * Retrieves users based on optional filters.
     */
    static async find(filters) {
        try {
            // Placeholder: Replace with actual DB SELECT statement with WHERE clause
            let results = users;

            if (filters.user_id) { // [cite: 39]
                results = results.filter(u => u.user_id === filters.user_id);
            } else if (filters.mob_num) { // [cite: 39]
                // Need to clean the input mob_num first if it has prefixes
                // For simplicity here, assuming input is already cleaned 10-digit number
                results = results.filter(u => u.mob_num === filters.mob_num);
            } else if (filters.manager_id) { // [cite: 40]
                results = results.filter(u => u.manager_id === filters.manager_id);
            }
            // If no filters, return all (results = users) [cite: 38]

            // In a real app, this would return the result from the DB query.
            return results; 
        } catch (error) {
            logger.error(`Database error during user retrieval: ${error.message}`, { filters: filters });
            throw new Error('Database retrieval failed.');
        }
    }

    /**
     * Deletes a user by user_id or mob_num.
     */
    static async delete(data) {
        // Placeholder: Replace with actual DB DELETE statement or soft delete logic
        const key = data.user_id ? 'user_id' : 'mob_num';
        const value = data.user_id || data.mob_num;

        try {
            // Find index to simulate check if user exists
            const index = users.findIndex(u => u[key] === value);

            if (index === -1) {
                return false; // User not found [cite: 54]
            }

            // Placeholder: Execute DB DELETE
            users.splice(index, 1);
            logger.info(`User successfully deleted by ${key}: ${value}`);
            return true;

        } catch (error) {
            logger.error(`Database error during user deletion: ${error.message}`, { key: key, value: value });
            throw new Error('Database deletion failed.');
        }
    }

    /**
     * Updates one or more users based on the update data.
     */
    static async update(userIds, updateData, cleanedMobile, formattedPan) {
        const updateFields = { ...updateData, updated_at: new Date().toISOString() };
        
        // Use cleaned/formatted data if they exist in the request body (from validation middleware)
        if (cleanedMobile) {
            updateFields.mob_num = cleanedMobile;
        }
        if (formattedPan) {
            updateFields.pan_num = formattedPan;
        }

        const updatedUserIds = [];

        try {
            for (const userId of userIds) {
                const userIndex = users.findIndex(u => u.user_id === userId);

                if (userIndex === -1) {
                    logger.warn(`Update failed: User ID ${userId} not found.`);
                    continue; // Skip if user not found
                }

                // Special handling for manager_id update [cite: 73]
                if (updateFields.manager_id && users[userIndex].manager_id !== updateFields.manager_id) {
                    // Mark current entry as is_active=false [cite: 73]
                    // In a real DB, this might be an 'archive' operation or history log.
                    users[userIndex].is_active = false;
                    logger.info(`User ID ${userId}: Old manager entry marked inactive.`);
                    
                    // Create a new entry with the updated manager_id [cite: 73]
                    const newUserEntry = {
                        ...users[userIndex], // Copy all data
                        user_id: users[userIndex].user_id, // Keep the same user_id
                        manager_id: updateFields.manager_id,
                        created_at: new Date().toISOString(), // New creation time for the new entry
                        updated_at: new Date().toISOString(),
                        is_active: true,
                    };
                    users.push(newUserEntry);
                    updatedUserIds.push(userId);
                    logger.info(`User ID ${userId}: New manager entry created.`);

                } else {
                    // Standard update for other fields (including if manager_id is not changed)
                    users[userIndex] = { ...users[userIndex], ...updateFields };
                    updatedUserIds.push(userId);
                }
            }

            // Placeholder: Execute DB UPDATE/INSERT operations
            logger.info(`Successfully processed updates for ${updatedUserIds.length} users.`);
            return updatedUserIds;

        } catch (error) {
            logger.error(`Database error during user update: ${error.message}`, { userIds: userIds, updateData: updateData });
            throw new Error('Database update failed.');
        }
    }
}

module.exports = UserModel;