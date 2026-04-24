/**
 * sms.js — Twilio SMS sender
 * Handles sending replies back to users via Twilio's REST API.
 * Splits messages that exceed 1 SMS segment (160 chars) into labelled parts.
 */

const twilio = require('twilio');

let twilioClient = null;

function getClient() {
  if (!twilioClient) {
    twilioClient = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
  return twilioClient;
}

const SINGLE_SMS_LIMIT = 160;  // GSM-7 chars per single SMS
const MULTI_SMS_LIMIT  = 153;  // GSM-7 chars per segment in a multi-part SMS
const MAX_PARTS        = 10;   // hard cap — never send more than 10 SMS parts

/**
 * Send an SMS reply to a user.
 * Automatically splits messages longer than 160 chars.
 *
 * @param {string} to      - Recipient phone number (E.164 format, e.g. +26771234567)
 * @param {string} message - The full reply text
 * @returns {Promise<Array>} Array of Twilio message SIDs
 */
async function sendSMS(to, message) {
  const from  = process.env.TWILIO_PHONE_NUMBER;
  const parts = splitMessage(message);
  const sids  = [];

  for (let i = 0; i < parts.length; i++) {
    const text = parts.length > 1
      ? `[${i + 1}/${parts.length}] ${parts[i]}`
      : parts[i];

    const msg = await getClient().messages.create({ body: text, from, to });
    sids.push(msg.sid);
    console.log(`[SMS] Sent part ${i + 1}/${parts.length} to ${to} → SID: ${msg.sid}`);
  }

  return sids;
}

/**
 * Split a long message into SMS-compatible segments.
 * Tries to split at sentence or word boundaries for readability.
 *
 * @param {string} text - Full message text
 * @returns {string[]}  - Array of message parts
 */
function splitMessage(text) {
  if (text.length <= SINGLE_SMS_LIMIT) return [text];

  const parts   = [];
  let   remaining = text;

  while (remaining.length > 0 && parts.length < MAX_PARTS) {
    if (remaining.length <= MULTI_SMS_LIMIT) {
      parts.push(remaining.trim());
      break;
    }

    // Try to split at a sentence boundary (. ! ?) within the limit
    let cutAt = MULTI_SMS_LIMIT;
    const sentenceEnd = remaining.lastIndexOf('.', MULTI_SMS_LIMIT);
    const bangEnd     = remaining.lastIndexOf('!', MULTI_SMS_LIMIT);
    const questEnd    = remaining.lastIndexOf('?', MULTI_SMS_LIMIT);
    const bestSentence = Math.max(sentenceEnd, bangEnd, questEnd);

    if (bestSentence > MULTI_SMS_LIMIT * 0.6) {
      cutAt = bestSentence + 1; // include the punctuation
    } else {
      // Fall back to word boundary
      const wordEnd = remaining.lastIndexOf(' ', MULTI_SMS_LIMIT);
      if (wordEnd > MULTI_SMS_LIMIT * 0.5) cutAt = wordEnd;
    }

    parts.push(remaining.substring(0, cutAt).trim());
    remaining = remaining.substring(cutAt).trim();
  }

  return parts;
}

/**
 * Validate that a Twilio webhook request is genuine.
 * Call this in your Express route before processing.
 *
 * @param {string} authToken    - Your Twilio Auth Token
 * @param {string} signature    - X-Twilio-Signature header value
 * @param {string} url          - Full URL of the webhook endpoint
 * @param {object} params       - POST body parameters from Twilio
 * @returns {boolean}
 */
function validateWebhook(authToken, signature, url, params) {
  return twilio.validateRequest(authToken, signature, url, params);
}

module.exports = { sendSMS, splitMessage, validateWebhook };
