/**
 * test-local.js
 * ─────────────────────────────────────────────────────────────────
 * Local CLI simulator — chat with your SMS AI assistant directly
 * in the terminal WITHOUT needing Twilio or a real phone.
 *
 * Usage:
 *   node test-local.js
 *   node test-local.js +26771234567    ← simulate a specific number
 * ─────────────────────────────────────────────────────────────────
 */

require('dotenv').config();

const readline = require('readline');
const { ask }                              = require('./src/claude');
const { isCommand, handleCommand }         = require('./src/commands');
const { getHistory, addMessage, clearHistory, checkRateLimit } = require('./src/db');
const { sanitise, logger }                 = require('./src/helpers');

const PHONE = process.argv[2] || '+26771000001'; // test phone number

const rl = readline.createInterface({
  input : process.stdin,
  output: process.stdout,
});

function prompt() {
  rl.question('\nYou: ', async (input) => {
    const message = sanitise(input);
    if (!message) { prompt(); return; }

    if (message.toLowerCase() === 'exit' || message.toLowerCase() === 'quit') {
      console.log('\nSession ended.\n');
      rl.close();
      process.exit(0);
    }

    try {
      let reply;

      if (isCommand(message)) {
        reply = await handleCommand(PHONE, message);
      } else {
        if (!checkRateLimit(PHONE)) {
          reply = 'Rate limit exceeded. Please wait before sending more messages.';
        } else {
          const history = getHistory(PHONE);
          reply = await ask(history, message);
          addMessage(PHONE, 'user', message);
          addMessage(PHONE, 'assistant', reply);
        }
      }

      console.log('\nAssistant: ' + reply);
    } catch (err) {
      console.error('\nError:', err.message);
    }

    prompt();
  });
}

// ── Main ──────────────────────────────────────────────────────────
if (!process.env.ANTHROPIC_API_KEY) {
  console.error('\n❌  ANTHROPIC_API_KEY not set in .env — cannot start test.\n');
  process.exit(1);
}

console.log('═══════════════════════════════════════════');
console.log('   SMS AI Assistant — Local Test Mode');
console.log('═══════════════════════════════════════════');
console.log(`   Simulating phone: ${PHONE}`);
console.log('   Type your message and press Enter.');
console.log('   Type EXIT to quit.\n');
console.log('   Commands: HELP, RESET, STATUS, ABOUT, STOP');
console.log('═══════════════════════════════════════════\n');

prompt();
