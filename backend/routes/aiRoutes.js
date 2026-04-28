// backend/routes/aiRoutes.js
// ============================
// NEW FILE — adds two endpoints without touching any existing code.
//
// Endpoints added:
//   GET  /api/recommend?email=user@example.com&topN=6
//   GET  /api/search-skills?q=frontend&topN=10
//
// Both call the Python service on http://localhost:5002.
// If Python is offline, both return a graceful fallback so the app
// never breaks for the user.
//
// ── To activate, add 2 lines to server.js ─────────────────────────────────
//   import aiRoutes from './routes/aiRoutes.js';   // near other imports
//   app.use('/api', aiRoutes);                      // after app.use('/api/auth', ...)
// ────────────────────────────────────────────────────────────────────────────

import express   from 'express';
import User      from '../models/User.js';

const router = express.Router();

// ── Config ────────────────────────────────────────────────────────────────────
const ML_URL     = process.env.ML_SERVICE_URL || 'http://localhost:5002';
const TIMEOUT_MS = 15_000;   // 15 s — model can be slow on cold start

// ── Helper: POST to Python service with timeout ───────────────────────────────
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
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`ML ${res.status}: ${txt}`);
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') throw new Error('ML service timed out');
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/recommend?email=user@example.com&topN=6
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Returns:
 * {
 *   "recommendedUsers": [
 *     {
 *       "_id": "...", "name": "Priya", "email": "...",
 *       "score": 84.2, "reason": "Can teach you: Figma",
 *       "skillsHave": [...], "skillsWant": [...],
 *       "avatar": "...", "bio": "...", "experience": "..."
 *     }
 *   ],
 *   "recommendedSkills": [
 *     { "skill": "Adobe XD", "reason": "Pairs well with Figma", "confidence": 0.72 }
 *   ],
 *   "ai_powered": true
 * }
 */
router.get('/recommend', async (req, res) => {
  const { email, topN = 6 } = req.query;

  if (!email) return res.status(400).json({ message: 'email is required' });

  try {
    // 1. Load current user
    const currentUser = await User.findOne({ email }).lean();
    if (!currentUser) return res.status(404).json({ message: 'User not found' });

    // 2. Load all other users
    const otherUsers = await User.find({ email: { $ne: email } }).lean();

    // 3. Call Python service
    const mlData = await callML('/recommend', {
      currentUser: {
        email:      currentUser.email,
        skillsHave: currentUser.skillsHave || [],
        skillsWant: currentUser.skillsWant || [],
      },
      otherUsers: otherUsers.map(u => ({
        _id:          u._id.toString(),
        email:        u.email,
        name:         u.name,
        avatar:       u.avatar,
        bio:          u.bio,
        experience:   u.experience,
        level:        u.level,
        availability: u.availability,
        skillsHave:   u.skillsHave || [],
        skillsWant:   u.skillsWant || [],
      })),
      topN: parseInt(topN),
    });

    return res.json({
      recommendedUsers:  mlData.recommendedUsers  || [],
      recommendedSkills: mlData.recommendedSkills || [],
      currentUserEmail:  email,
      ai_powered:        true,
    });

  } catch (err) {
    console.error('[/api/recommend] ML error:', err.message);

    // ── Graceful fallback: keyword-based recommendations ──────────────────
    // App continues to work even if Python is offline
    try {
      const currentUser = await User.findOne({ email }).lean();
      if (!currentUser) return res.status(404).json({ message: 'User not found' });

      const fallbackUsers = await User.find({
        email:      { $ne: email },
        skillsHave: { $in: currentUser.skillsWant || [] },
      }).lean();

      return res.json({
        recommendedUsers: fallbackUsers.slice(0, parseInt(topN)).map(u => ({
          ...u,
          _id:    u._id.toString(),
          score:  null,
          reason: 'Keyword match (AI offline)',
        })),
        recommendedSkills: [],
        currentUserEmail:  email,
        ai_powered:        false,
        notice:            'AI service offline — keyword fallback active',
      });
    } catch (fb) {
      return res.status(500).json({ message: 'Recommendation service unavailable', error: err.message });
    }
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/search-skills?q=frontend&topN=10
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Returns:
 * {
 *   "results": [
 *     { "skill": "React",  "score": 82.4, "relevance": "high"   },
 *     { "skill": "Vue.js", "score": 74.1, "relevance": "high"   },
 *     { "skill": "HTML",   "score": 68.3, "relevance": "medium" }
 *   ],
 *   "query": "frontend",
 *   "total": 3,
 *   "ai_powered": true
 * }
 */
router.get('/search-skills', async (req, res) => {
  const { q, topN = 10 } = req.query;

  if (!q || !q.trim()) return res.status(400).json({ message: 'q parameter is required' });

  try {
    const mlData = await callML('/search', {
      query: q.trim(),
      topN:  parseInt(topN),
    });

    return res.json({
      results:    mlData.results || [],
      query:      q.trim(),
      total:      mlData.total  || 0,
      ai_powered: true,
    });

  } catch (err) {
    console.error('[/api/search-skills] ML error:', err.message);

    // ── Graceful fallback: simple case-insensitive substring search ───────
    const SKILLS = [
      "Python","JavaScript","React","Vue.js","Angular","Node.js","Express",
      "Django","Flask","FastAPI","Java","C++","C#","Go","Rust","TypeScript",
      "Machine Learning","Deep Learning","Data Science","DevOps","Docker",
      "Kubernetes","AWS","GCP","Azure","Firebase","MongoDB","PostgreSQL",
      "MySQL","Redis","UI/UX Design","Figma","Adobe XD","Flutter",
      "React Native","SwiftUI","Android","iOS","Blockchain","Solidity","Web3",
      "Cybersecurity","Ethical Hacking","Graphic Design","Video Editing",
      "Content Writing","SEO","Digital Marketing","Excel","Tableau","Power BI",
      "HTML","CSS","TypeScript","SQL","Dart","Swift","Kotlin",
    ];

    const query  = q.toLowerCase().trim();
    const results = SKILLS
      .filter(s => s.toLowerCase().includes(query))
      .slice(0, parseInt(topN))
      .map(s => ({ skill: s, score: null, relevance: "keyword" }));

    return res.json({
      results,
      query:      q.trim(),
      total:      results.length,
      ai_powered: false,
      notice:     'AI service offline — keyword fallback active',
    });
  }
});

export default router;
