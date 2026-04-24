/**
 * server.js — Main Express webhook server
 * Receives inbound SMS from Twilio, processes through Claude, replies via SMS.
 *
 * Twilio webhook flow:
 *   User sends SMS → Twilio POSTs to /webhook/sms → We reply via Twilio API
 */

require('dotenv').config();

const express = require('express');
const { sendSMS, validateWebhook } = require('./src/sms');
const { ask }                       = require('./src/claude');
const { isCommand, handleCommand }  = require('./src/commands');
const { getHistory, addMessage, checkRateLimit } = require('./src/db');
const { sanitise, normalisePhone, maskPhone, logger } = require('./src/helpers');

// ── Validate required environment variables ───────────────────────
const REQUIRED_ENV = [
  'ANTHROPIC_API_KEY',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_PHONE_NUMBER',
];
const missing = REQUIRED_ENV.filter(k => !process.env[k]);
if (missing.length) {
  console.error(`\n❌  Missing required environment variables:\n   ${missing.join('\n   ')}`);
  console.error('\n   Copy .env.example to .env and fill in your keys.\n');
  process.exit(1);
}

const app  = express();
const PORT = process.env.PORT || 3000;

// Parse URL-encoded bodies (Twilio sends form-encoded POST)
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// ── Health check ──────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    status : 'running',
    service: 'SMS AI Assistant',
    version: '1.0.0',
    uptime : Math.floor(process.uptime()) + 's',
  });
});

app.get('/health', (req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// ── Inbound SMS webhook ───────────────────────────────────────────
app.post('/webhook/sms', async (req, res) => {
  // Acknowledge Twilio immediately with empty TwiML (we reply via API, not TwiML)
  res.set('Content-Type', 'text/xml');
  res.send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');

  // Extract Twilio fields
  const rawPhone  = req.body.From  || '';
  const rawBody   = req.body.Body  || '';
  const toNumber  = req.body.To    || '';

  // Validate the webhook is genuinely from Twilio (skip in development)
  if (process.env.NODE_ENV === 'production' && process.env.VALIDATE_TWILIO === 'true') {
    const signature = req.headers['x-twilio-signature'] || '';
    const url       = `${process.env.PUBLIC_URL}/webhook/sms`;
    const valid     = validateWebhook(process.env.TWILIO_AUTH_TOKEN, signature, url, req.body);
    if (!valid) {
      logger.warn(`Invalid Twilio signature from ${maskPhone(rawPhone)}`);
      return;
    }
  }

  const phone   = normalisePhone(rawPhone);
  const message = sanitise(rawBody);

  if (!phone || !message) {
    logger.warn('Received empty phone or message body — ignoring');
    return;
  }

  logger.info(`Inbound SMS from ${maskPhone(phone)}: "${message.substring(0, 60)}${message.length > 60 ? '...' : ''}"`);

  try {
    // ── Rate limit check ──────────────────────────────────────────
    if (!checkRateLimit(phone)) {
      logger.warn(`Rate limit exceeded for ${maskPhone(phone)}`);
      await sendSMS(phone,
        'You have reached the message limit (20 per hour). ' +
        'Please wait an hour before sending more messages.'
      );
      return;
    }

    // ── Special command handling ──────────────────────────────────
    if (isCommand(message)) {
      const cmdReply = await handleCommand(phone, message);
      if (cmdReply) {
        logger.info(`Command reply to ${maskPhone(phone)}: "${cmdReply.substring(0, 60)}..."`);
        await sendSMS(phone, cmdReply);
        return;
      }
    }

    // ── Get conversation history ──────────────────────────────────
    const history = getHistory(phone);

    // ── Ask Claude ────────────────────────────────────────────────
    logger.info(`Sending to Claude for ${maskPhone(phone)} (history: ${history.length} msgs)`);
    const reply = await ask(history, message);
    logger.info(`Claude reply to ${maskPhone(phone)}: "${reply.substring(0, 80)}..."`);

    // ── Persist to conversation history ──────────────────────────
    addMessage(phone, 'user',      message);
    addMessage(phone, 'assistant', reply);

    // ── Send SMS reply ────────────────────────────────────────────
    await sendSMS(phone, reply);

  } catch (err) {
    logger.error(`Error processing message from ${maskPhone(phone)}:`, err.message);

    // Determine user-facing error message
    let errMsg = 'Sorry, something went wrong. Please try again in a moment.';
    if (err.message && err.message.toLowerCase().includes('rate')) {
      errMsg = 'The AI service is busy right now. Please try again in a few minutes.';
    } else if (err.message && err.message.toLowerCase().includes('api')) {
      errMsg = 'Could not reach the AI service. Please try again shortly.';
    }

    try {
      await sendSMS(phone, errMsg);
    } catch (sendErr) {
      logger.error('Also failed to send error SMS:', sendErr.message);
    }
  }
});

// ── Admin: view stats (protect in production!) ────────────────────
app.get('/admin/stats', (req, res) => {
  const adminKey = req.headers['x-admin-key'] || req.query.key;
  if (process.env.ADMIN_KEY && adminKey !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { getUserCount } = require('./src/db');
  res.json({
    users : getUserCount(),
    uptime: Math.floor(process.uptime()) + 's',
    memory: process.memoryUsage(),
    time  : new Date().toISOString(),
  });
});

// ── Admin: send a test SMS ─────────────────────────────────────────
app.post('/admin/test-sms', async (req, res) => {
  const adminKey = req.headers['x-admin-key'] || req.body.key;
  if (process.env.ADMIN_KEY && adminKey !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { to, message } = req.body;
  if (!to || !message) return res.status(400).json({ error: 'to and message required' });
  try {
    const sids = await sendSMS(to, message);
    res.json({ ok: true, sids });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── 404 handler ───────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Global error handler ──────────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error('Unhandled Express error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Start server ──────────────────────────────────────────────────
app.listen(PORT, () => {
  logger.info(`\n======================================`);
  logger.info(`  SMS AI Assistant — Server Running`);
  logger.info(`======================================`);
  logger.info(`  Port     : ${PORT}`);
  logger.info(`  Webhook  : POST /webhook/sms`);
  logger.info(`  Health   : GET  /health`);
  logger.info(`  Env      : ${process.env.NODE_ENV || 'development'}`);
  logger.info(`======================================\n`);
  logger.info('Waiting for inbound SMS messages...\n');
});

module.exports = app;
