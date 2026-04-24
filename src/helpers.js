/**
 * helpers.js — Utility functions
 */

/**
 * Sanitise an incoming SMS body.
 * Strips control characters, trims whitespace, normalises newlines.
 * @param {string} text
 * @returns {string}
 */
function sanitise(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // strip control chars
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim()
    .substring(0, 1600); // hard cap incoming message length
}

/**
 * Normalise a phone number to E.164 format.
 * Handles common variants like 00267..., 267..., 07...
 * Defaults country code to Botswana (+267) if no country code is present.
 *
 * @param {string} phone
 * @param {string} defaultCountryCode - e.g. '267'
 * @returns {string} E.164 format, e.g. +26771234567
 */
function normalisePhone(phone, defaultCountryCode = '267') {
  if (!phone) return phone;
  let p = phone.replace(/[\s\-().]/g, ''); // strip spaces, dashes, parens, dots

  if (p.startsWith('+')) return p; // already E.164
  if (p.startsWith('00')) return '+' + p.substring(2); // 00267... → +267...
  if (p.startsWith('0') && p.length <= 10) {
    // Local format: 071234567 → +267 71234567
    return '+' + defaultCountryCode + p.substring(1);
  }
  if (!p.startsWith(defaultCountryCode)) {
    return '+' + defaultCountryCode + p;
  }
  return '+' + p;
}

/**
 * Mask a phone number for safe logging.
 * +26771234567 → +267***4567
 * @param {string} phone
 * @returns {string}
 */
function maskPhone(phone) {
  if (!phone || phone.length < 6) return '***';
  const visible = 4;
  return phone.substring(0, phone.length - visible - 3).replace(/./g, '*')
    .padStart(phone.length - visible, phone.substring(0, 4))
    + phone.slice(-visible);
}

/**
 * Format a timestamp as a readable local string.
 * @param {number|Date} ts
 * @returns {string}
 */
function formatTime(ts) {
  return new Date(ts).toLocaleString('en-ZA', { timeZone: 'Africa/Gaborone' });
}

/**
 * Simple logger with timestamps and levels.
 */
const logger = {
  info:  (...a) => console.log( `[${new Date().toISOString()}] INFO `, ...a),
  warn:  (...a) => console.warn(`[${new Date().toISOString()}] WARN `, ...a),
  error: (...a) => console.error(`[${new Date().toISOString()}] ERROR`, ...a),
  debug: (...a) => {
    if (process.env.DEBUG === 'true') console.log(`[${new Date().toISOString()}] DEBUG`, ...a);
  },
};

module.exports = { sanitise, normalisePhone, maskPhone, formatTime, logger };
