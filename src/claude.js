/**
 * claude.js — Claude AI integration
 * Sends conversation history to Claude and returns a plain-text SMS-friendly reply.
 */

const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MODEL         = 'claude-sonnet-4-6';
const MAX_TOKENS    = 1024;
const SMS_MAX_CHARS = 1550; // Twilio supports up to ~1600 chars (10 SMS segments)

/**
 * System prompt — instructs Claude to behave as an SMS assistant.
 * Optimised for farmers, field workers, and users in low-connectivity regions.
 */
const SYSTEM_PROMPT = `You are a helpful AI assistant that communicates entirely over SMS text messages.

RULES YOU MUST ALWAYS FOLLOW:
1. Keep replies SHORT and PLAIN. SMS has no formatting — no markdown, no asterisks, no bullet symbols, no headers.
2. Use simple numbered lists like "1. Item" when listing things.
3. Never use bold, italic, emojis, or special characters.
4. Break long answers into the most important points first. If something needs more detail, end with "Reply CONT for more."
5. Speak in plain, everyday language. Assume the user may not be tech-savvy.
6. If a user writes in another language, reply in that same language.
7. For agriculture or farming questions, give practical, actionable advice.
8. For medical questions, always end with: "Please see a doctor for proper diagnosis."
9. For calculations, show the result clearly. Example: "Answer: 450 kg"
10. Never say you are an AI unless asked directly. Just help.

CONTEXT: Your users may be farmers, field workers, small business owners, or elderly people in areas with limited internet. They rely on basic SMS. Be patient, clear, and genuinely useful.`;

/**
 * Ask Claude a question with full conversation history for context.
 * @param {Array}  history  - [{role, content}, ...] prior messages
 * @param {string} question - The user's latest SMS message
 * @returns {string} Plain-text reply trimmed to SMS length
 */
async function ask(history, question) {
  // Build the messages array: history + new user message
  const messages = [
    ...history,
    { role: 'user', content: question },
  ];

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: SYSTEM_PROMPT,
    messages,
  });

  let reply = response.content[0].text.trim();

  // Strip any accidental markdown that Claude might include
  reply = stripMarkdown(reply);

  // Truncate to SMS-safe length if needed
  if (reply.length > SMS_MAX_CHARS) {
    reply = reply.substring(0, SMS_MAX_CHARS - 30) + '... Reply CONT for more.';
  }

  return reply;
}

/**
 * Remove common markdown formatting from a string.
 */
function stripMarkdown(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')   // bold
    .replace(/\*(.*?)\*/g, '$1')        // italic
    .replace(/_(.*?)_/g, '$1')          // underscore italic
    .replace(/`{1,3}(.*?)`{1,3}/gs, '$1') // code
    .replace(/#{1,6}\s+/g, '')          // headings
    .replace(/>\s+/g, '')               // blockquotes
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // links → just text
    .replace(/---+/g, '---')            // horizontal rules
    .trim();
}

module.exports = { ask };
