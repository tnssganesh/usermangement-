// middleware/validation.js
const Joi = require('joi');
const { cleanMobileNumber, validateAndFormatPAN } = require('../utils/helper');
const logger = require('../utils/logger');
const db = require('../config/db'); // Assuming you have a db connection object

// --- Joi Schemas ---

// Reusable schema definitions for common fields
const userIdSchema = Joi.string().guid({ version: 'uuidv4' }).required().messages({
    'string.guid': 'user_id must be a valid UUID v4 format.',
    'any.required': 'user_id is required for this operation.'
});

const managerIdSchema = Joi.string().guid({ version: 'uuidv4' }).required().messages({
    'string.guid': 'manager_id must be a valid UUID v4 format.',
    'any.required': 'manager_id is required.'
});

const fullNameSchema = Joi.string().min(3).max(100).required().messages({
    'string.empty': 'full_name must not be empty.',
    'any.required': 'full_name is required.'
});

// Custom Joi type for mobile number validation and cleaning
const mobileNumSchema = Joi.string().required().custom((value, helpers) => {
    const cleanedNum = cleanMobileNumber(value);
    if (!cleanedNum) {
        return helpers.error('any.invalid', { message: 'mob_num must be a valid 10-digit mobile number, optionally including "0" or "+91" prefix.' });
    }
    // Attach the cleaned number to the request body for later use in the controller
    helpers.state.ancestors[0].cleaned_mob_num = cleanedNum;
    return value;
}, 'Mobile Number Validation').messages({
    'any.required': 'mob_num is required.'
});

// Custom Joi type for PAN number validation and formatting
const panNumSchema = Joi.string().required().custom((value, helpers) => {
    const formattedPan = validateAndFormatPAN(value);
    if (!formattedPan) {
        return helpers.error('any.invalid', { message: 'pan_num must be a valid PAN number (e.g., ABCDE1234F).' });
    }
    // Attach the formatted PAN to the request body for later use in the controller
    helpers.state.ancestors[0].formatted_pan_num = formattedPan;
    return value;
}, 'PAN Number Validation').messages({
    'any.required': 'pan_num is required.'
});

// --- Endpoint Schemas ---

// 1.1 /create_user Schema
const createUserSchema = Joi.object({
    full_name: fullNameSchema, 
    mob_num: mobileNumSchema,
    pan_num: panNumSchema,
    manager_id: managerIdSchema,
    // Fields added by custom validation helpers
    cleaned_mob_num: Joi.any().strip(), 
    formatted_pan_num: Joi.any().strip(),
});

// 1.2 /get_users Schema
const getUsersSchema = Joi.object({
    user_id: Joi.string().guid({ version: 'uuidv4' }),
    mob_num: Joi.string(),
    manager_id: Joi.string().guid({ version: 'uuidv4' }),
}).min(0).messages({ // min(0) allows an empty payload for retrieving all users
    'object.base': 'Payload must be a JSON object.'
});

// 1.3 /delete_user Schema
const deleteUserSchema = Joi.object({
    user_id: Joi.string().guid({ version: 'uuidv4' }),
    mob_num: Joi.string(),
}).or('user_id', 'mob_num').messages({ // Requires at least one of the fields
    'object.missing': 'Either user_id or mob_num is required to delete a user.'
});

// Update data schema, allowing fields to be optional but using the same validation logic
const updateDataSchema = Joi.object({
    full_name: fullNameSchema.optional(),
    mob_num: mobileNumSchema.optional(),
    pan_num: panNumSchema.optional(),
    manager_id: managerIdSchema.optional(),
    // Fields added by custom validation helpers
    cleaned_mob_num: Joi.any().strip(), 
    formatted_pan_num: Joi.any().strip(),
}).min(1).messages({
    'object.min': 'update_data must contain at least one field to update.'
});

// 1.4 /update_user Schema
const updateUserSchema = Joi.object({
    user_ids: Joi.array().items(Joi.string().guid({ version: 'uuidv4' })).min(1).required().messages({
        'array.min': 'user_ids must contain at least one user UUID.',
        'any.required': 'user_ids is required.'
    }),
    update_data: updateDataSchema.required().messages({
        'any.required': 'update_data object is required.'
    })
});

// --- Generic Validation Function ---

/**
 * Executes Joi validation and handles manager_id status check.
 * @param {Joi.Schema} schema - The Joi schema to validate against.
 * @param {boolean} checkManager - Flag to perform the active manager check.
 */
const validate = (schema, checkManager = false) => async (req, res, next) => {
    
    try {
        // Use Joi to validate the request body
        const { error, value } = schema.validate(req.body, { 
            abortEarly: false, 
            allowUnknown: true // Allows extra keys but focuses on required ones
        });

        if (error) {
            // Map Joi errors to a list of meaningful messages
            const details = error.details.map(d => ({
                key: d.context.key,
                message: d.message.replace(/['"]\S*?['"]\s*/, '') // Clean up Joi's quotes
            }));
            
            logger.error(`Validation failed for ${req.path}`, { errors: details, payload: req.body });
            return res.status(400).json({ 
                status: 'error', 
                message: 'Input validation failed.', 
                details 
            });
        }
        
        
        // --- Custom Business Logic Validation (Manager Active Check) ---
        if (checkManager && value.manager_id) {
            const managerId = value.manager_id;
            // NOTE: In a real app, this would be an async database call.
            const manager = await db.getManagerStatus(managerId); 
           // console.log(manager.is_active !== 1);
            if (!manager || manager.is_active !== 1) {
                logger.warn(`Manager check failed: Manager ID ${managerId} is inactive or does not exist.`);
                return res.status(400).json({ 
                    status: 'error', 
                    message: `Manager ID ${managerId} is invalid or not active.` 
                });
            }
        }

        // Attach the validated and potentially cleaned/formatted data to the request
        req.validatedBody = value; 
        
        next();
    } catch (err) {
        // Handle unexpected errors during validation (e.g., database connection error in manager check)
        next(err); 
    }
};

// --- Exported Middleware ---
module.exports = {
    validateCreateUser: validate(createUserSchema, true),
    validateGetUsers: validate(getUsersSchema),
    validateDeleteUser: validate(deleteUserSchema),
    // For update, the manager_id check should apply only if it exists in update_data
    validateUpdateUser: async (req, res, next) => {
        // First validate the structure and data types
        const { error, value } = updateUserSchema.validate(req.body, { abortEarly: false, allowUnknown: true });
        
        if (error) {
            // Handle Joi schema errors
            const details = error.details.map(d => ({ key: d.context.key, message: d.message.replace(/['"]\S*?['"]\s*/, '') }));
            logger.error(`Validation failed for ${req.path}`, { errors: details, payload: req.body });
            return res.status(400).json({ status: 'error', message: 'Input validation failed.', details });
        }

        // If manager_id is being updated, perform the active check
        if (value.update_data && value.update_data.manager_id) {
             const managerId = value.update_data.manager_id;
             try {
                // NOTE: In a real app, this would be an async database call.
                const manager = await db.getManagerStatus(managerId); 

                if (!manager || manager.is_active !== true) {
                    logger.warn(`Manager check failed: Manager ID ${managerId} is inactive or does not exist during update.`);
                    return res.status(400).json({ 
                        status: 'error', 
                        message: `Manager ID ${managerId} provided in update_data is invalid or not active.` 
                    });
                }
            } catch (err) {
                 next(err); // Pass DB error to error handler
                 return;
            }
        }
        
        // Attach the validated data
        req.validatedBody = value;
        next();
    }
};