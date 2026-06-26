const express = require('express');
const { Resend } = require('resend');
const readline = require('readline');

// ==========================================
// CONFIGURATION
// ==========================================
const DOMAIN = 'contact.erripuku.engineer';
const RESEND_API_KEY = 're_PSHocVaS_F54enLXTmddSansHXo3DMnHm';
const PORT = process.env.PORT || 3000;

// Initialize Resend Client
const resend = new Resend(RESEND_API_KEY);
const app = express();
app.use(express.json());

let senderEmail = '';
let receivedEmails = []; // In-memory store for webhook emails

// ==========================================
// CLI PROMPT SETUP
// ==========================================
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

rl.question(`\n✉️  Welcome to the Node.js Email App!\nWhat email prefix would you like to use? (e.g., info, alerts)\n[enter name]: `, (prefix) => {
    const cleanPrefix = prefix.trim() || 'info';
    senderEmail = `${cleanPrefix}@${DOMAIN}`;
    
    console.log(`\n✅ Sender configured as: ${senderEmail}`);
    console.log(`🚀 Starting server on port ${PORT}...`);
    
    startServer();
    rl.close();
});

// ==========================================
// SERVER ROUTES & LOGIC
// ==========================================
function startServer() {
    
    // 1. Serve the Frontend UI
    app.get('/', (req, res) => {
        res.send(HTML_UI);
    });

    // 2. Endpoint to send a regular email
    app.post('/api/send', async (req, res) => {
        const { to, subject, html } = req.body;
        try {
            const data = await resend.emails.send({
                from: senderEmail,
                to: to,
                subject: subject,
                html: html
            });
            res.json({ success: true, data });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // 3. Endpoint to send an OTP
    app.post('/api/send-otp', async (req, res) => {
        const { to } = req.body;
        // Generate a 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString(); 
        
        try {
            const data = await resend.emails.send({
                from: senderEmail,
                to: to,
                subject: 'Your Verification Code',
                html: `
                    <div style="font-family: sans-serif; padding: 20px; text-align: center;">
                        <h2>Authentication Request</h2>
                        <p>Your one-time password (OTP) is:</p>
                        <h1 style="font-size: 32px; letter-spacing: 5px; color: #3b82f6;">${otp}</h1>
                        <p>This code is valid for 10 minutes.</p>
                    </div>
                `
            });
            // We return the OTP in the response purely for testing/demo purposes.
            // In a real app, you would save it to a DB and NOT send it back to the client.
            res.json({ success: true, data, generatedOtp: otp });
        } catch (error) {
            res.status(500).json({ success: false, error: error.message });
        }
    });

    // 4. Webhook endpoint to RECEIVE emails
    // You must configure this URL in the Resend Dashboard under Webhooks
    app.post('/api/webhook', (req, res) => {
        const payload = req.body;
        receivedEmails.unshift({
            timestamp: new Date().toISOString(),
            payload: payload
        });
        console.log("📥 New email received via webhook!");
        res.status(200).send('Webhook processed');
    });

    // 5. Endpoint to fetch received emails for the UI
    app.get('/api/received-emails', (req, res) => {
        res.json({ senderEmail, emails: receivedEmails });
    });

    app.listen(PORT, () => {
        console.log(`\n🌐 App is running and ready!`);
        console.log(`➡️  Open http://localhost:${PORT} in your browser.`);
        console.log(`\nTo receive emails locally, run 'npx ngrok http ${PORT}' and paste the ngrok webhook URL into your Resend dashboard.`);
    });
}

// ==========================================
// FRONTEND HTML UI (Embedded)
// ==========================================
const HTML_UI = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Resend Node Email App</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet">
</head>
<body class="bg-gray-50 text-gray-800 font-sans p-6">
    <div class="max-w-6xl mx-auto">
        <header class="mb-8 text-center">
            <h1 class="text-3xl font-bold text-gray-900"><i class="fa-solid fa-paper-plane text-blue-500"></i> Email Service App</h1>
            <p class="text-gray-500 mt-2" id="sender-display">Loading sender configuration...</p>
        </header>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
            <!-- Left Column: Sending Tools -->
            <div class="space-y-6">
                <!-- Send Regular Email -->
                <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h2 class="text-xl font-semibold mb-4 border-b pb-2">Send Standard Email</h2>
                    <form id="send-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700">To Address</label>
                            <input type="email" id="send-to" required class="mt-1 block w-full rounded-md border-gray-300 border p-2 focus:ring-blue-500 focus:border-blue-500" placeholder="recipient@example.com">
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Subject</label>
                            <input type="text" id="send-subject" required class="mt-1 block w-full rounded-md border-gray-300 border p-2 focus:ring-blue-500 focus:border-blue-500" placeholder="Hello World">
                        </div>
                        <div>
                            <label class="block text-sm font-medium text-gray-700">Message (HTML supported)</label>
                            <textarea id="send-html" rows="4" required class="mt-1 block w-full rounded-md border-gray-300 border p-2 focus:ring-blue-500 focus:border-blue-500" placeholder="<h1>Hello</h1><p>This is a test message.</p>"></textarea>
                        </div>
                        <button type="submit" class="w-full bg-blue-600 text-white font-medium py-2 px-4 rounded-md hover:bg-blue-700 transition">Send Email</button>
                    </form>
                    <div id="send-status" class="mt-3 text-sm hidden"></div>
                </div>

                <!-- Send OTP -->
                <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h2 class="text-xl font-semibold mb-4 border-b pb-2">Send OTP Verification</h2>
                    <form id="otp-form" class="space-y-4">
                        <div>
                            <label class="block text-sm font-medium text-gray-700">To Address</label>
                            <input type="email" id="otp-to" required class="mt-1 block w-full rounded-md border-gray-300 border p-2 focus:ring-green-500 focus:border-green-500" placeholder="user@example.com">
                        </div>
                        <button type="submit" class="w-full bg-green-600 text-white font-medium py-2 px-4 rounded-md hover:bg-green-700 transition">Generate & Send OTP</button>
                    </form>
                    <div id="otp-status" class="mt-3 text-sm hidden"></div>
                </div>
            </div>

            <!-- Right Column: Receiving -->
            <div class="bg-white p-6 rounded-xl shadow-sm border border-gray-100 h-[800px] flex flex-col">
                <div class="flex justify-between items-center mb-4 border-b pb-2">
                    <h2 class="text-xl font-semibold">Inbox (Webhooks)</h2>
                    <button onclick="fetchEmails()" class="text-blue-500 hover:text-blue-700"><i class="fa-solid fa-rotate-right"></i> Refresh</button>
                </div>
                <div class="text-sm text-gray-500 mb-4 bg-blue-50 p-3 rounded">
                    <i class="fa-solid fa-circle-info text-blue-400"></i> To receive emails locally, expose port 3000 using ngrok and add <code>https://YOUR_NGROK_URL/api/webhook</code> to the Resend Webhooks dashboard.
                </div>
                
                <div id="email-list" class="flex-1 overflow-y-auto space-y-4 pr-2">
                    <div class="text-center text-gray-400 mt-10">No emails received yet. Waiting for webhooks...</div>
                </div>
            </div>
        </div>
    </div>

    <script>
        // Set Sender UI
        fetch('/api/received-emails').then(r => r.json()).then(data => {
            document.getElementById('sender-display').innerHTML = `Currently sending from: <span class="font-bold text-blue-600">${data.senderEmail}</span>`;
        });

        // Handle Send Email
        document.getElementById('send-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const statusDiv = document.getElementById('send-status');
            statusDiv.className = 'mt-3 text-sm text-gray-500 block';
            statusDiv.innerText = 'Sending...';

            const payload = {
                to: document.getElementById('send-to').value,
                subject: document.getElementById('send-subject').value,
                html: document.getElementById('send-html').value,
            };

            try {
                const response = await fetch('/api/send', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const result = await response.json();
                if(result.success) {
                    statusDiv.className = 'mt-3 text-sm text-green-600 block';
                    statusDiv.innerText = '✅ Email sent successfully! (ID: ' + result.data.data.id + ')';
                    e.target.reset();
                } else {
                    throw new Error(result.error);
                }
            } catch(err) {
                statusDiv.className = 'mt-3 text-sm text-red-600 block';
                statusDiv.innerText = '❌ Error: ' + err.message;
            }
        });

        // Handle Send OTP
        document.getElementById('otp-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const statusDiv = document.getElementById('otp-status');
            statusDiv.className = 'mt-3 text-sm text-gray-500 block';
            statusDiv.innerText = 'Generating and sending...';

            try {
                const response = await fetch('/api/send-otp', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ to: document.getElementById('otp-to').value })
                });
                const result = await response.json();
                if(result.success) {
                    statusDiv.className = 'mt-3 text-sm text-green-600 block';
                    statusDiv.innerHTML = `✅ OTP Sent! <br>For testing, the generated OTP is: <strong>${result.generatedOtp}</strong>`;
                    e.target.reset();
                } else {
                    throw new Error(result.error);
                }
            } catch(err) {
                statusDiv.className = 'mt-3 text-sm text-red-600 block';
                statusDiv.innerText = '❌ Error: ' + err.message;
            }
        });

        // Fetch Webhook Emails
        async function fetchEmails() {
            try {
                const response = await fetch('/api/received-emails');
                const data = await response.json();
                const list = document.getElementById('email-list');
                
                if (data.emails.length === 0) {
                    list.innerHTML = '<div class="text-center text-gray-400 mt-10">No emails received yet. Waiting for webhooks...</div>';
                    return;
                }

                list.innerHTML = '';
                data.emails.forEach(email => {
                    // Extracting data from Resend Webhook payload structure
                    const from = email.payload.data?.from || 'Unknown Sender';
                    const subject = email.payload.data?.subject || 'No Subject';
                    const text = email.payload.data?.text || 'No text content available.';
                    
                    const div = document.createElement('div');
                    div.className = 'border border-gray-200 rounded-lg p-4 bg-gray-50 hover:bg-white transition shadow-sm';
                    div.innerHTML = `
                        <div class="flex justify-between items-start mb-2">
                            <div>
                                <p class="font-semibold text-gray-900">${from}</p>
                                <p class="text-sm font-medium text-gray-700">${subject}</p>
                            </div>
                            <span class="text-xs text-gray-400">${new Date(email.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <p class="text-sm text-gray-600 bg-white p-2 border rounded mt-2 max-h-32 overflow-y-auto">${text}</p>
                    `;
                    list.appendChild(div);
                });
            } catch(err) {
                console.error("Failed to fetch emails:", err);
            }
        }

        // Fetch initial emails on load
        fetchEmails();
        // Auto refresh every 10 seconds
        setInterval(fetchEmails, 10000);
    </script>
</body>
</html>
`;