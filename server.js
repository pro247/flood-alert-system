require('dotenv').config();
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const AfricasTalking = require('africastalking');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.json());
app.use(express.static('public'));

console.log('Username:', process.env.AT_USERNAME);
console.log('API Key defined:', !!process.env.AT_API_KEY);

// --- Africa's Talking setup ---
const at = AfricasTalking({
    username: process.env.AT_USERNAME,
    apiKey: process.env.AT_API_KEY,
});
const sms = at.SMS;

// --- Flood threshold ---
const FLOOD_THRESHOLD = 2.5; // meters

// --- Subscribers list ---
const subscribers = [
    { name: 'Tamanda Kamoto', phone: '+265991001001', zone: 'Zone A', channel: 'sms' },
    { name: 'John Phiri', phone: '+265991001002', zone: 'Zone A', channel: 'ws' },
    { name: 'Doreen Abel', phone: '+265991001003', zone: 'Zone B', channel: 'sms' },
    { name: 'Peter Mwale', phone: '+265991001004', zone: 'Zone B', channel: 'ws' },
];

// --- WebSocket broadcast ---
function broadcast(data) {
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN)
            client.send(JSON.stringify(data));
    });
}

wss.on('connection', (ws) => {
    console.log('Dashboard connected');
    ws.send(JSON.stringify({ type: 'connected', msg: 'Flood alert server ready' }));
});

// --- Alert route ---
app.post('/alert', async (req, res) => {
    const { level, zone } = req.body;

    // --- Threshold check ---
    if (level < FLOOD_THRESHOLD) {
        console.log(`[INFO] Water level ${level}m is below threshold (${FLOOD_THRESHOLD}m). No alert sent.`);
        return res.json({
            status: 'below_threshold',
            level,
            threshold: FLOOD_THRESHOLD,
            message: `Water level ${level}m is below the ${FLOOD_THRESHOLD}m alert threshold. No alerts sent.`
        });
    }

    console.log(`[ALERT] Water level ${level}m exceeds threshold (${FLOOD_THRESHOLD}m). Sending alerts...`);

    const targets = subscribers.filter(s => !zone || s.zone === zone);
    const smsTargets = targets.filter(s => s.channel === 'sms').map(s => s.phone);
    const wsTargets = targets.filter(s => s.channel === 'ws');

    const message = `FLOOD ALERT: Water level ${level}m in ${zone || 'your area'}. Move to higher ground immediately.`;
    //const message = `FLOOD ALERT: Madzi anu pa mlingo wa ${level}m mudera ${zone || 'lanu'}. pitani ku malo okwera msanga.`;

    // Send SMS via Africa's Talking
    if (smsTargets.length > 0) {
        try {
            const result = await sms.send({
                to: smsTargets,
                message: message,
                //from: process.env.AT_SENDER_ID || 'FLOOD',
            });
            console.log('[AT SMS] Response:', JSON.stringify(result, null, 2));
        } catch (err) {
            console.error('[AT SMS] Error:', err.message);
        }
    }

    // Send WebSocket alerts
    wsTargets.forEach((s, i) => {
        setTimeout(() => {
            broadcast({ type: 'flood_alert', level, zone: s.zone, message });
            console.log(`[WS] -> ${s.name}: ${message}`);
        }, i * 100);
    });

    res.json({ status: 'sent', sms: smsTargets.length, ws: wsTargets.length });
});

server.listen(3000, () =>
    console.log('Server running on http://localhost:3000')
);