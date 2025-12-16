// routes/userRoutes.js
const express = require('express');
const router = express.Router();

// Import Controller functions and Validation Middleware
const userController = require('../controllers/userController');
const { 
    validateCreateUser, 
    validateGetUsers, 
    validateDeleteUser, 
    validateUpdateUser 
} = require('../middleware/validation');

/**
 * * --- User Management API Endpoints ---
 * */

// 1.1 Create User Endpoint
// Method: POST
// Endpoint: /create_user
router.post(
    '/create_user', 
    validateCreateUser, // Middleware for input validation
    userController.createUser
);

// 1.2 Get Users Endpoint
// Method: POST
// Endpoint: /get_users
router.post(
    '/get_users', 
    validateGetUsers, // Middleware to check for optional filters
    userController.getUsers
);

// 1.3 Delete User Endpoint
// Method: POST
// Endpoint: /delete_user
router.post(
    '/delete_user', 
    validateDeleteUser, // Middleware to ensure either user_id or mob_num is present
    userController.deleteUser
);

// 1.4 Update User Endpoint
// Method: POST
// Endpoint: /update_user
router.post(
    '/update_user', 
    validateUpdateUser, // Middleware for validating update data
    userController.updateUser
);


module.exports = router;