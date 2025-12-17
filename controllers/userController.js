// controllers/userController.js
const UserModel = require('../models/userModel');
const logger = require('../utils/logger');

/**
 * 1.1 Handles the /create_user POST request.
 */
const createUser = async (req, res, next) => {
    // req.validatedBody contains the data passed after validation, 
    // including cleaned mobile and formatted PAN.
    const userData = req.validatedBody;
    console.log(userData);
    logger.info(`Attempting to create user: ${userData.full_name}`);
    
    try {
        const result = await UserModel.create(userData);
        
        return res.status(201).json({
            status: 'success',
            message: 'User created successfully.', // [cite: 27]
            data: result
        });
        
    } catch (error) {
        // Pass the error to the centralized error handler middleware
        error.status = 500;
        next(error);
    }
};

/**
 * 1.2 Handles the /get_users POST request.
 */
const getUsers = async (req, res, next) => {
    // Filters are optional, retrieve from validated body
    const filters = req.validatedBody || {};

    logger.info(`Attempting to retrieve users with filters: ${JSON.stringify(filters)}`);

    try {
        const users = await UserModel.find(filters);

        return res.status(200).json({
            status: 'success',
            message: `${users.length} users retrieved.`,
            users: users, // [cite: 41]
        });

    } catch (error) {
        error.status = 500;
        next(error);
    }
};

/**
 * 1.3 Handles the /delete_user POST request.
 */
const deleteUser = async (req, res, next) => {
    // Data contains either user_id or mob_num
    const deleteData = req.validatedBody;

    logger.info(`Attempting to delete user with data: ${JSON.stringify(deleteData)}`);

    try {
        const success = await UserModel.delete(deleteData);

        if (success) {
            return res.status(200).json({
                status: 'success',
                message: 'User deleted successfully.' // [cite: 54]
            });
        } else {
            // User not found
            logger.warn('Delete failed: User not found in database.');
            return res.status(404).json({
                status: 'error',
                message: 'User not found.' // [cite: 54]
            });
        }
    } catch (error) {
        error.status = 500;
        next(error);
    }
};

/**
 * 1.4 Handles the /update_user POST request.
 */
const updateUser = async (req, res, next) => {
    const { user_ids, update_data, cleaned_mob_num, formatted_pan_num } = req.validatedBody;

    logger.info(`Attempting to update ${user_ids.length} users.`);

    try {
        const updatedUsers = await UserModel.update(
            user_ids, 
            update_data,
            cleaned_mob_num, // Pass cleaned/formatted data if available
            formatted_pan_num
        );

        if (updatedUsers.length === 0) {
            logger.warn('Update failed: None of the provided user IDs were found.');
            return res.status(404).json({
                status: 'error',
                message: 'Update failed. None of the provided user IDs were found in the database.'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: `Successfully updated ${updatedUsers.length} user(s).`, // [cite: 74]
            updated_user_ids: updatedUsers
        });

    } catch (error) {
        error.status = 500;
        next(error);
    }
};

module.exports = {
    createUser,
    getUsers,
    deleteUser,
    updateUser,
};