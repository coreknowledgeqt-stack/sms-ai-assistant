/**
 * commands.js — Special SMS command handler
 * Intercepts short commands before they reach Claude.
 * Commands are case-insensitive and work with or without a leading slash.
 */

const db = require('./db');

/**
 * All recognised commands.
 * Each entry: { triggers: string[], handle: async (phone) => string }
 */
const COMMANDS = [
  {
    triggers: ['help', '/help', 'hi', 'hello', 'start', '/start'],
    handle: async (phone) => {
      return (
        'AI Assistant via SMS\n' +
        '--------------------\n' +
        'Just text any question and I will reply.\n\n' +
        'Commands:\n' +
        'RESET  - Start a new conversation\n' +
        'STATUS - See your usage stats\n' +
        'HELP   - Show this message\n\n' +
        'Examples:\n' +
        '- What is the best time to plant maize?\n' +
        '- Convert 50 kg to pounds\n' +
        '- How do I treat rust on wheat?\n' +
        '- What does VAT mean?\n\n' +
        'Tip: I remember the last 10 messages. Text RESET to clear.'
      );
    },
  },

  {
    triggers: ['reset', '/reset', 'clear', '/clear', 'new', '/new'],
    handle: async (phone) => {
      db.clearHistory(phone);
      return (
        'Conversation cleared. I have forgotten our previous chat.\n' +
        'You can start fresh with any new question.'
      );
    },
  },

  {
    triggers: ['status', '/status', 'stats', '/stats'],
    handle: async (phone) => {
      const stats    = db.getStats(phone);
      const users    = db.getUserCount();
      const inWindow = db.checkRateLimit(phone);
      return (
        'Your Status\n' +
        '-----------\n' +
        `Messages in memory: ${stats.messages}/10\n` +
        `Using service since: ${stats.since || 'Today'}\n` +
        `Total users: ${users}\n` +
        `Rate limit: ${inWindow ? 'OK' : 'Limit reached — try again in 1 hour'}`
      );
    },
  },

  {
    triggers: ['stop', '/stop', 'unsubscribe', 'cancel', 'quit'],
    handle: async (phone) => {
      db.clearHistory(phone);
      return (
        'You have been unsubscribed. Your data has been cleared.\n' +
        'Text HELP to start again anytime.'
      );
    },
  },

  {
    triggers: ['about', '/about', 'info', '/info'],
    handle: async (phone) => {
      return (
        'SMS AI Assistant\n' +
        '----------------\n' +
        'Powered by Claude AI.\n' +
        'No app, no login, no internet needed on your side.\n' +
        'Works on any phone that can send and receive SMS.\n\n' +
        'Built for farmers, field workers, and anyone without reliable internet.\n\n' +
        'Text HELP for available commands.'
      );
    },
  },
];

/**
 * Check if an incoming message is a special command.
 * @param {string} message - Raw SMS text from user
 * @returns {boolean}
 */
function isCommand(message) {
  const text = message.trim().toLowerCase();
  return COMMANDS.some(cmd => cmd.triggers.includes(text));
}

/**
 * Handle a command and return the reply string.
 * @param {string} phone   - Sender's phone number
 * @param {string} message - Raw SMS text from user
 * @returns {Promise<string|null>} Reply string, or null if not a command
 */
async function handleCommand(phone, message) {
  const text = message.trim().toLowerCase();
  const cmd  = COMMANDS.find(c => c.triggers.includes(text));
  if (!cmd) return null;
  return await cmd.handle(phone);
}

module.exports = { isCommand, handleCommand };
