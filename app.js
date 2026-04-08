require('dotenv').config();
const express = require('express');
const AfricasTalking = require('africastalking')({
    apiKey: process.env.AT_API_KEY,
    username: process.env.sandbox
});

const app = express();
app.use(express.json()); // Allow the app to read JSON data

// 1. ADMIN SECURITY MIDDLEWARE
const adminOnly = (req, res, next) => {
    const providedKey = req.headers['x-admin-key'];
    if (providedKey === process.env.ADMIN_SECRET_KEY) {
        next(); // Access granted
    } else {
        res.status(403).json({ error: "Unauthorized: Admin access only." });
    }
};

// 2. PROTECTED SMS ALERT ROUTE
app.post('/send-alert', adminOnly, async (req, res) => {
    const { phoneNumbers, message } = req.body;

    try {
        const result = await AfricasTalking.SMS.send({
            to: phoneNumbers, // Array of numbers: ['+254700...', '+254711...']
            message: message
        });
        res.json({ success: true, details: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.listen(3000, () => console.log('Server running on port 3000'));
