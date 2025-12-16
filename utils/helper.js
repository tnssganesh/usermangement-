// utils/helper.js

// Regex to validate a 10-digit mobile number
// Note: This regex assumes the number, after cleaning, is exactly 10 digits.
const MOBILE_REGEX = /^\d{10}$/;

// Regex to validate a standard Indian PAN number: 
// 5 letters (first 4 specify status/type, 5th is initial of surname/name) 
// + 4 digits + 1 letter.
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

/**
 * Cleans the mobile number by removing common prefixes like '+91' or '0'.
 * @param {string} mobNum - The mobile number string.
 * @returns {string} The cleaned 10-digit mobile number, or null if invalid.
 */
function cleanMobileNumber(mobNum) {
    if (!mobNum || typeof mobNum !== 'string') return null;

    // 1. Remove non-digit characters except for '+' (initially)
    let cleaned = mobNum.replace(/[^\d+]/g, '');

    // 2. Remove common prefixes
    // If it starts with '+91', remove it.
    if (cleaned.startsWith('+91')) {
        cleaned = cleaned.substring(3);
    } 
    // If it starts with '0' (and is not just '0'), remove it.
    else if (cleaned.startsWith('0') && cleaned.length > 1) {
        cleaned = cleaned.substring(1);
    }
    
    // 3. Final validation: Must be a 10-digit number
    if (MOBILE_REGEX.test(cleaned)) {
        return cleaned;
    }

    return null; // Return null if validation fails
}

/**
 * Validates and converts the PAN number to uppercase.
 * @param {string} panNum - The PAN number string.
 * @returns {string} The uppercase PAN number if valid, or null if invalid.
 */
function validateAndFormatPAN(panNum) {
    if (!panNum || typeof panNum !== 'string') return null;

    const formattedPan = panNum.toUpperCase();

    // The regex already ensures it's 10 characters and follows the pattern.
    if (PAN_REGEX.test(formattedPan)) {
        return formattedPan;
    }

    return null;
}

module.exports = {
    cleanMobileNumber,
    validateAndFormatPAN,
    MOBILE_REGEX,
    PAN_REGEX
};