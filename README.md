# SMS AI Assistant

An AI assistant that works entirely over SMS — no app, no login, no internet required on the user's side.
Built for farmers, field workers, small business owners, and anyone in low-connectivity regions.

---

## How It Works

```
User sends SMS
     ↓
Twilio receives it and POSTs to your server
     ↓
Server sends the message + conversation history to Claude AI
     ↓
Claude replies in plain SMS-friendly text
     ↓
Twilio sends the reply back to the user's phone
```

---

## Quick Start

### Step 1 — Get Your API Keys

**Twilio (free trial):**
1. Sign up at https://www.twilio.com/try-twilio
2. Get a free phone number (can send/receive SMS)
3. Copy your Account SID, Auth Token, and phone number

**Anthropic (Claude):**
1. Sign up at https://console.anthropic.com
2. Create an API key

---

### Step 2 — Configure Environment

```bash
# Copy the example file
copy .env.example .env
```

Edit `.env` and fill in:
```
ANTHROPIC_API_KEY=sk-ant-...
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1234567890
```

---

### Step 3 — Start the Server

```bash
npm start
```

You should see:
```
SMS AI Assistant — Server Running
Port     : 3000
Webhook  : POST /webhook/sms
```

---

### Step 4 — Expose to the Internet (for local testing)

Twilio needs to reach your server. Use ngrok for local testing:

```bash
# Install ngrok: https://ngrok.com/download
ngrok http 3000
```

Copy the HTTPS URL it gives you, e.g.:
```
https://abc123.ngrok-free.app
```

---

### Step 5 — Set Twilio Webhook

1. Go to https://console.twilio.com
2. Click **Phone Numbers → Manage → Active Numbers**
3. Click your number
4. Under **Messaging → A Message Comes In**, set:
   - **Webhook**: `https://abc123.ngrok-free.app/webhook/sms`
   - **HTTP Method**: `POST`
5. Click Save

---

### Step 6 — Test It

Send a text to your Twilio number from any phone:
```
Hello
```

You should get back the help menu. Then ask anything:
```
What is the best fertiliser for maize in sandy soil?
```

---

## SMS Commands

| Command | What It Does |
|---------|-------------|
| `HELP` or `HI` | Show welcome message and commands |
| `RESET` | Clear conversation history |
| `STATUS` | See your message count and usage |
| `ABOUT` | Information about the service |
| `STOP` | Unsubscribe and clear your data |

---

## Project Structure

```
sms-ai-assistant/
├── server.js          ← Express webhook server (entry point)
├── src/
│   ├── claude.js      ← Claude AI integration
│   ├── sms.js         ← Twilio SMS sender + message splitter
│   ├── db.js          ← Conversation history (JSON file store)
│   ├── commands.js    ← Special SMS command handler
│   └── helpers.js     ← Phone normalisation, logging, sanitising
├── data/              ← Auto-created, stores conversations.json
├── .env               ← Your credentials (never commit this)
├── .env.example       ← Template
└── package.json
```

---

## Deployment to Production

### Option A — Render.com (free tier)

1. Push code to GitHub (without `.env`)
2. Go to https://render.com → New Web Service
3. Connect your GitHub repo
4. Set all environment variables in Render's dashboard
5. Set `NODE_ENV=production` and `VALIDATE_TWILIO=true`
6. Update your Twilio webhook URL to your Render URL

### Option B — Railway.app

1. Install Railway CLI: `npm i -g @railway/cli`
2. `railway login && railway init && railway up`
3. Set environment variables in Railway dashboard

---

## Key Features

- **No app required** — works on any phone with SMS
- **Conversation memory** — remembers last 10 messages per user
- **Multi-part SMS** — long answers split into numbered parts
- **Rate limiting** — 20 messages per user per hour
- **Phone normalisation** — handles +267, 00267, 071... formats
- **Commands** — HELP, RESET, STATUS, STOP
- **Error handling** — graceful fallback SMS on any failure
- **Twilio signature validation** — optional webhook security
- **Admin endpoints** — /admin/stats and /admin/test-sms

---

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Claude API key |
| `TWILIO_ACCOUNT_SID` | Yes | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Yes | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | Yes | Your Twilio SMS number |
| `PORT` | No | Server port (default: 3000) |
| `NODE_ENV` | No | `development` or `production` |
| `VALIDATE_TWILIO` | No | `true` to verify webhook signatures |
| `PUBLIC_URL` | No | Your public server URL (for validation) |
| `ADMIN_KEY` | No | Secret key for /admin routes |
| `DEBUG` | No | `true` for verbose logging |
