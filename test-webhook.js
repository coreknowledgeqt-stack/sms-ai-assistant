/**
 * test-webhook.js
 * ─────────────────────────────────────────────────────────────────
 * Fires fake Twilio POST requests to your local server so you can
 * test the full webhook flow without a real phone or ngrok.
 *
 * Start the server first: npm start
 * Then in a second terminal: node test-webhook.js
 * ─────────────────────────────────────────────────────────────────
 */

const http = require('http');
const qs   = require('querystring');

const SERVER_URL = process.env.TEST_SERVER || 'http://localhost:3000';
const TEST_PHONE = '+26771999888';

const TEST_MESSAGES = [
  'HELP',
  'What crops grow well in Botswana in summer?',
  'How much fertiliser do I need for 2 hectares of maize?',
  'Convert 50 kilograms to pounds',
  'STATUS',
  'What are signs of foot and mouth disease in cattle?',
  'RESET',
];

async function postSMS(body) {
  const payload = qs.stringify({
    From        : TEST_PHONE,
    To          : '+1234567890',
    Body        : body,
    MessageSid  : 'SM' + Math.random().toString(36).substr(2, 32),
    AccountSid  : 'ACtest',
    NumMedia    : '0',
  });

  return new Promise((resolve, reject) => {
    const url    = new URL('/webhook/sms', SERVER_URL);
    const options = {
      hostname: url.hostname,
      port    : url.port || 80,
      path    : url.pathname,
      method  : 'POST',
      headers : {
        'Content-Type'  : 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(payload),
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function checkHealth() {
  return new Promise((resolve, reject) => {
    const url = new URL('/health', SERVER_URL);
    http.get(url.toString(), (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => resolve(res.statusCode === 200));
    }).on('error', reject);
  });
}

async function main() {
  console.log('═══════════════════════════════════════════');
  console.log('   SMS Webhook Test Runner');
  console.log('═══════════════════════════════════════════');
  console.log(`   Server: ${SERVER_URL}`);
  console.log(`   From  : ${TEST_PHONE}\n`);

  // Check server is up
  try {
    const healthy = await checkHealth();
    if (!healthy) throw new Error('Health check failed');
    console.log('✅  Server is running\n');
  } catch (e) {
    console.error('❌  Server not reachable at', SERVER_URL);
    console.error('   Start it first with: npm start\n');
    process.exit(1);
  }

  // Fire each test message
  for (const msg of TEST_MESSAGES) {
    console.log(`─────────────────────────────────────────`);
    console.log(`📱  Sending: "${msg}"`);
    try {
      const result = await postSMS(msg);
      console.log(`✅  Webhook responded: HTTP ${result.status}`);
      console.log(`   (Check server terminal for Claude reply)`);
    } catch (e) {
      console.error(`❌  Failed: ${e.message}`);
    }
    // Small delay between messages
    await new Promise(r => setTimeout(r, 2500));
  }

  console.log('\n═══════════════════════════════════════════');
  console.log('   All test messages sent.');
  console.log('   Check your server terminal for AI replies.');
  console.log('═══════════════════════════════════════════\n');
}

main();
