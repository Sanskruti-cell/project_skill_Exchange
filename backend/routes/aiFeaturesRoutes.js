// backend/routes/aiFeaturesRoutes.js
// =====================================
// NEW FILE — zero changes to any existing file except 2 lines in server.js.
//
// Adds four new endpoints:
//   POST /api/check-spam      → spam detection (calls Python /detect-spam)
//   POST /api/predict-level   → level prediction (calls Python /predict-level)
//   POST /api/trust-score     → trust score (calls Python /trust-score)
//   POST /api/chat            → AI chat assistant (calls Claude API directly)
//
// ── To activate: add 2 lines to server.js ──────────────────────────────────
//   import aiFeaturesRoutes from './routes/aiFeaturesRoutes.js';
//   app.use('/api', aiFeaturesRoutes);
// ────────────────────────────────────────────────────────────────────────────

import express from 'express';
import User    from '../models/User.js';

const router = express.Router();

// ── Config ────────────────────────────────────────────────────────────────────
const ML_URL         = process.env.ML_SERVICE_URL  || 'http://localhost:5003';
const ANTHROPIC_KEY  = process.env.ANTHROPIC_API_KEY || '';   // set in .env
const TIMEOUT_MS     = 15_000;

// ── Helper: call the Python ML service ───────────────────────────────────────
async function callML(path, body) {
  const controller = new AbortController();
  const timer      = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${ML_URL}${path}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
      signal:  controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`ML ${res.status}: ${await res.text()}`);
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') throw new Error('ML service timed out (15 s)');
    throw err;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// 1. POST /api/check-spam
// ════════════════════════════════════════════════════════════════════════════
/**
 * Body:
 *   { "text": "single message" }
 *   OR { "texts": ["msg1", "msg2"] }
 *
 * Response:
 *   [{ "text": "...", "label": "spam"|"clean", "confidence": 0.94, "spam_prob": 0.06 }]
 */
router.post('/check-spam', async (req, res) => {
  const { text, texts } = req.body;
  if (!text && !texts) {
    return res.status(400).json({ message: 'Provide "text" or "texts"' });
  }
  try {
    const result = await callML('/detect-spam', { text, texts });
    return res.json(result);
  } catch (err) {
    console.error('[/api/check-spam]', err.message);
    // Fallback: basic keyword heuristic so app never fully breaks
    const inputTexts = texts || (text ? [text] : []);
    const SPAM_KEYWORDS = [
      'free money', 'cash prize', 'click here', 'send password',
      'credit card', 'guaranteed returns', 'win lottery', 'act now',
      'limited offer', 'bitcoin investment', 'urgent account',
    ];
    const fallback = inputTexts.map(t => {
      const lower    = (t || '').toLowerCase();
      const isSpam   = SPAM_KEYWORDS.some(kw => lower.includes(kw));
      return {
        text:       t,
        label:      isSpam ? 'spam' : 'clean',
        confidence: null,
        spam_prob:  null,
        fallback:   true,
        notice:     'AI service offline — keyword fallback',
      };
    });
    return res.json(fallback);
  }
});

// ════════════════════════════════════════════════════════════════════════════
// 2. POST /api/predict-level
// ════════════════════════════════════════════════════════════════════════════
/**
 * Body:  { "email": "user@example.com" }
 *   OR   { "user": { skillsHave, bio, exchangeCount, experience } }
 *
 * If email is given, we load the user from MongoDB automatically.
 *
 * Response:
 *   { "level": "intermediate", "confidence": 0.82, "reasoning": [...] }
 */
router.post('/predict-level', async (req, res) => {
  let user = req.body.user;

  // If email provided, load user from DB
  if (!user && req.body.email) {
    try {
      const dbUser = await User.findOne({ email: req.body.email }).lean();
      if (!dbUser) return res.status(404).json({ message: 'User not found' });
      user = {
        skillsHave:    dbUser.skillsHave    || [],
        bio:           dbUser.bio           || '',
        exchangeCount: dbUser.exchangeCount || 0,
        experience:    dbUser.experience    || 'beginner',
      };
    } catch (err) {
      return res.status(500).json({ message: 'DB error', error: err.message });
    }
  }

  if (!user) return res.status(400).json({ message: 'Provide "email" or "user" object' });

  try {
    const result = await callML('/predict-level', { user });
    return res.json(result);
  } catch (err) {
    console.error('[/api/predict-level]', err.message);
    // Fallback: simple rule-based
    const n = (user.skillsHave || []).length;
    const e = user.exchangeCount || 0;
    const level = n >= 8 || e >= 20 ? 'expert'
                : n >= 4 || e >= 5  ? 'intermediate'
                :                     'beginner';
    return res.json({
      level,
      confidence: null,
      reasoning:  ['AI service offline — rule-based fallback'],
      fallback:   true,
    });
  }
});

// ════════════════════════════════════════════════════════════════════════════
// 3. POST /api/trust-score
// ════════════════════════════════════════════════════════════════════════════
/**
 * Body:  { "email": "user@example.com" }
 *   OR   { "user": { name, bio, avatar, onboardingComplete,
 *                    skillsHave, skillsWant, exchangeCount, rating, experience } }
 *
 * Response:
 *   { "score": 78, "grade": "B", "label": "Reliable", "factors": [...] }
 */
router.post('/trust-score', async (req, res) => {
  let user = req.body.user;

  // If email provided, load full user from DB
  if (!user && req.body.email) {
    try {
      const dbUser = await User.findOne({ email: req.body.email }).lean();
      if (!dbUser) return res.status(404).json({ message: 'User not found' });
      user = {
        name:               dbUser.name,
        bio:                dbUser.bio,
        avatar:             dbUser.avatar,
        onboardingComplete: dbUser.onboardingComplete,
        skillsHave:         dbUser.skillsHave    || [],
        skillsWant:         dbUser.skillsWant    || [],
        exchangeCount:      dbUser.exchangeCount || 0,
        rating:             dbUser.rating        || 0,
        experience:         dbUser.experience    || 'beginner',
      };
    } catch (err) {
      return res.status(500).json({ message: 'DB error', error: err.message });
    }
  }

  if (!user) return res.status(400).json({ message: 'Provide "email" or "user" object' });

  try {
    const result = await callML('/trust-score', { user });
    return res.json(result);
  } catch (err) {
    console.error('[/api/trust-score]', err.message);
    // Fallback: simple heuristic
    const have  = (user.skillsHave || []).length;
    const exch  = user.exchangeCount || 0;
    const score = Math.min(100, have * 5 + exch * 3 + (user.rating || 0) * 4);
    return res.json({
      score,
      grade:   score >= 70 ? 'B' : score >= 50 ? 'C' : 'D',
      label:   score >= 70 ? 'Reliable' : 'Building Trust',
      factors: [],
      fallback: true,
      notice:  'AI service offline — simplified fallback',
    });
  }
});

// ════════════════════════════════════════════════════════════════════════════
// 4. POST /api/chat
// ════════════════════════════════════════════════════════════════════════════
/**
 * Body:
 *   {
 *     "message":     "What skill should I learn next?",
 *     "history":     [{ "role": "user"|"assistant", "content": "..." }],
 *     "userContext": { "name": "Arjun", "skillsHave": [...], "skillsWant": [...] }
 *   }
 *
 * Response:
 *   {
 *     "reply":        "Based on your Python skills...",
 *     "suggestions":  ["Show me a learning path", "How do I send a request?"],
 *     "ai_powered":   true
 *   }
 *
 * Requires ANTHROPIC_API_KEY in .env
 * Falls back to a smart rule-based response if no key is set.
 */

// ── Rule-based fallback responses ────────────────────────────────────────────
const RULE_RESPONSES = [
  {
    keywords: ['learn next', 'what skill', 'suggest skill', 'recommend'],
    reply: (ctx) => {
      const wants = ctx?.skillsWant?.slice(0, 2).join(' and ') || 'the skills you listed';
      return `Based on your profile, I'd suggest focusing on **${wants}** next.\n\nHere's a simple path:\n1. Search for a match who teaches that skill\n2. Send them an exchange request\n3. Agree on a session schedule\n4. Teach them something you know in return!\n\nWould you like me to help you write a request message?`;
    },
  },
  {
    keywords: ['write message', 'help message', 'request message', 'what to say'],
    reply: (ctx) => {
      const name = ctx?.name || 'there';
      return `Here's a friendly message template you can personalise:\n\n*"Hi! I came across your profile and I'm really impressed by your skills. I'm currently learning ${ctx?.skillsWant?.[0] || 'new skills'} and noticed you have experience with that. I can offer to teach you ${ctx?.skillsHave?.[0] || 'what I know'} in return. Would you be open to a skill exchange? I'm flexible on timing!"*\n\nFeel free to adjust it to sound more like you, ${name}! 😊`;
    },
  },
  {
    keywords: ['how does', 'how do', 'explain', 'what is skill exchange', 'how it works'],
    reply: () => `SkillSwap works in **4 simple steps**:\n\n1. **Set up your profile** — add skills you teach + skills you want to learn\n2. **Get matched** — we find users who know what you want and want what you know\n3. **Send a request** — visit their profile and click "Request Exchange"\n4. **Exchange sessions** — they teach you, you teach them — no money, just knowledge!\n\nEvery exchange is free and builds both your skills. 🤝`,
  },
  {
    keywords: ['beginner', 'how to start', 'new here', 'just joined', 'first time'],
    reply: () => `Welcome to SkillSwap! Here's how to get started:\n\n✅ **Step 1** — Complete your profile (add a bio and avatar)\n✅ **Step 2** — List the skills you can teach\n✅ **Step 3** — List what you want to learn\n✅ **Step 4** — Browse matches and send your first request\n\nTip: Even one skill you're comfortable with is enough to start. You'd be surprised how many people want to learn what you know!`,
  },
  {
    keywords: ['learning path', 'roadmap', 'path for'],
    reply: (ctx) => {
      const target = ctx?.skillsWant?.[0] || 'your target skill';
      return `Here's a general learning path for **${target}**:\n\n1. **Foundations** (weeks 1–2) — Core concepts and syntax\n2. **Practice** (weeks 3–4) — Build small projects\n3. **Real projects** (month 2) — Apply to actual problems\n4. **Peer review** (ongoing) — Use SkillSwap exchanges for feedback!\n\nThe fastest way to learn is to both study AND teach. When you teach someone else, you reinforce your own understanding. Use SkillSwap for both!`;
    },
  },
];

function ruleBasedReply(message, userContext) {
  const lower = message.toLowerCase();
  for (const rule of RULE_RESPONSES) {
    if (rule.keywords.some(kw => lower.includes(kw))) {
      return rule.reply(userContext);
    }
  }
  // Default
  const name = userContext?.name ? `, ${userContext.name.split(' ')[0]}` : '';
  return `Great question${name}! I'm here to help you make the most of SkillSwap.\n\nI can help you with:\n• **Finding the right skills to learn** — just ask "what skill should I learn next?"\n• **Writing messages** — say "help me write a request message"\n• **Understanding the platform** — ask "how does skill exchange work?"\n• **Learning paths** — ask "give me a learning path for Python"\n\nWhat would you like to explore?`;
}

const SUGGESTIONS_DEFAULT = [
  "What skill should I learn next?",
  "Help me write a request message",
  "How does skill exchange work?",
];

function pickSuggestions(reply, ctx) {
  const low  = reply.toLowerCase();
  const sugg = [];
  if (low.includes('python') || low.includes('machine learning')) sugg.push("Show me a Python learning path");
  if (low.includes('message') || low.includes('request'))        sugg.push("Can you improve my message?");
  if (low.includes('match') || low.includes('connect'))          sugg.push("How do I find a good match?");
  if (ctx?.skillsWant?.length)  sugg.push(`How do I learn ${ctx.skillsWant[0]}?`);

  const all  = [...sugg, ...SUGGESTIONS_DEFAULT];
  const seen = new Set();
  return all.filter(s => { if (seen.has(s)) return false; seen.add(s); return true; }).slice(0, 3);
}

// ── System prompt ─────────────────────────────────────────────────────────────
function buildSystemPrompt(ctx) {
  let base = (
    "You are SkillBot, the helpful AI assistant for SkillSwap — a platform where " +
    "students exchange skills for free (no money). Help users: learn skills, write " +
    "friendly messages to matches, understand the platform, and plan learning paths. " +
    "Keep replies warm, concise, and encouraging. Use **bold** for key points. " +
    "Never suggest paid courses — SkillSwap is always free."
  );
  if (ctx && (ctx.skillsHave?.length || ctx.skillsWant?.length)) {
    base += `\n\nThis user's context:\n- Name: ${ctx.name || 'unknown'}\n` +
      `- Teaches: ${(ctx.skillsHave || []).slice(0, 5).join(', ') || 'none'}\n` +
      `- Wants to learn: ${(ctx.skillsWant || []).slice(0, 5).join(', ') || 'none'}`;
  }
  return base;
}

// ── Actual chat route ─────────────────────────────────────────────────────────
router.post('/chat', async (req, res) => {
  const { message, history = [], userContext } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ message: '"message" field is required' });
  }

  // ── Try Claude API if key is available ───────────────────────────────────
  if (ANTHROPIC_KEY) {
    const controller = new AbortController();
    const timer      = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      // Build messages array from history + new message
      const apiMessages = [
        ...(history || []).map(h => ({
          role:    h.role === 'bot' ? 'assistant' : 'user',
          content: h.content || h.text || '',
        })),
        { role: 'user', content: message },
      ];

      const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
        method:  'POST',
        headers: {
          'Content-Type':      'application/json',
          'x-api-key':         ANTHROPIC_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model:      'claude-3-haiku-20240307',   // fastest + cheapest
          max_tokens: 500,
          system:     buildSystemPrompt(userContext),
          messages:   apiMessages,
        }),
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!claudeRes.ok) {
        const errText = await claudeRes.text();
        throw new Error(`Claude API ${claudeRes.status}: ${errText}`);
      }

      const claudeData = await claudeRes.json();
      const reply      = claudeData.content?.[0]?.text || ruleBasedReply(message, userContext);

      return res.json({
        reply,
        suggestions: pickSuggestions(reply, userContext),
        ai_powered:  true,
        model:       'claude-3-haiku',
      });

    } catch (err) {
      clearTimeout(timer);
      console.error('[/api/chat] Claude API error:', err.message);
      // Fall through to rule-based
    }
  }

  // ── Rule-based fallback (no API key, or Claude failed) ────────────────────
  const reply = ruleBasedReply(message, userContext);
  return res.json({
    reply,
    suggestions: pickSuggestions(reply, userContext),
    ai_powered:  false,
    notice:      ANTHROPIC_KEY
      ? 'Claude API failed — using rule-based fallback'
      : 'Set ANTHROPIC_API_KEY in .env for real AI responses',
  });
});

export default router;
