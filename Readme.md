# User Management System (Node.js & SQLite)

A robust Node.js RESTful API for managing users with SQLite integration, featuring data validation, manager-linkage logic, and transactional updates.

## 🚀 Features
- **Create User**: Automatic mobile number cleaning and PAN formatting.
- **Retrieve Users**: Flexible filtering by `user_id`, `mob_num`, or `manager_id`.
- **Update User**: Supports bulk updates and manager transfers with historical tracking.
- **Delete User**: Logical soft-delete implementation.
- **Validation**: Strict schema validation using Joi.
- **Logging**: Detailed logging using Winston.

## 🛠️ Tech Stack
- **Backend**: Node.js, Express.js
- **Database**: SQLite3
- **Validation**: Joi
- **Logging**: Winston
- **ID Generation**: UUID v4

## ⚙️ Setup Instructions

1. **Clone the repository**:
   ```bash
   git clone <your-repo-url>
   cd "User Mangement"