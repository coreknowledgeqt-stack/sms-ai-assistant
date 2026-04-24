/**
 * db.js — Conversation history store
 * Persists per-phone-number conversation history to a local JSON file.
 * Each user gets their own message window (last MAX_HISTORY messages).
 */

const fs   = require('fs');
const path = require('path');

const DB_FILE      = path.join(__dirname, '..', 'data', 'conversations.json');
const MAX_HISTORY  = 10;   // messages per user kept in context
const MAX_USERS    = 5000; // cap stored users to prevent unbounded growth

// Rate-limit tracker (in-memory only, resets on restart)
const rateLimits = new Map(); // phone -> { count, windowStart }
const RATE_LIMIT_COUNT  = 20;          // max messages per window
const RATE_LIMIT_WINDOW = 60 * 60 * 1000; // 1 hour in ms

// ── Ensure data directory exists ─────────────────────────────────
function ensureDataDir() {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ── Load / save ───────────────────────────────────────────────────
function load() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function save(data) {
  ensureDataDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// ── Public API ────────────────────────────────────────────────────

/**
 * Get conversation history for a phone number.
 * Returns array of { role: 'user'|'assistant', content: string }
 */
function getHistory(phone) {
  const data = load();
  return (data[phone] && data[phone].messages) ? data[phone].messages : [];
}

/**
 * Append a message to a phone number's history.
 * Trims to MAX_HISTORY messages (keeping the most recent).
 */
function addMessage(phone, role, content) {
  const data = load();
  if (!data[phone]) {
    // Evict oldest user if we hit the cap
    const keys = Object.keys(data);
    if (keys.length >= MAX_USERS) {
      const oldest = keys.sort((a, b) => (data[a].updatedAt || 0) - (data[b].updatedAt || 0))[0];
      delete data[oldest];
    }
    data[phone] = { messages: [], createdAt: Date.now(), updatedAt: Date.now() };
  }

  data[phone].messages.push({ role, content });
  data[phone].updatedAt = Date.now();

  // Keep only the last MAX_HISTORY messages
  if (data[phone].messages.length > MAX_HISTORY) {
    data[phone].messages = data[phone].messages.slice(-MAX_HISTORY);
  }

  save(data);
}

/**
 * Clear all conversation history for a phone number.
 */
function clearHistory(phone) {
  const data = load();
  if (data[phone]) {
    data[phone].messages = [];
    data[phone].updatedAt = Date.now();
    save(data);
  }
}

/**
 * Get usage stats for a phone number.
 */
function getStats(phone) {
  const data = load();
  const user = data[phone];
  if (!user) return { messages: 0, since: null };
  return {
    messages: user.messages.length,
    since: user.createdAt ? new Date(user.createdAt).toDateString() : 'Unknown',
  };
}

/**
 * Rate limit check. Returns true if user is within limits, false if exceeded.
 */
function checkRateLimit(phone) {
  const now = Date.now();
  const entry = rateLimits.get(phone) || { count: 0, windowStart: now };

  // Reset window if expired
  if (now - entry.windowStart > RATE_LIMIT_WINDOW) {
    entry.count = 0;
    entry.windowStart = now;
  }

  entry.count += 1;
  rateLimits.set(phone, entry);

  return entry.count <= RATE_LIMIT_COUNT;
}

/**
 * Get total number of registered users.
 */
function getUserCount() {
  const data = load();
  return Object.keys(data).length;
}

module.exports = {
  getHistory,
  addMessage,
  clearHistory,
  getStats,
  checkRateLimit,
  getUserCount,
};
