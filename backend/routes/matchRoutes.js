// backend/routes/matchRoutes.js
// ===============================
// NEW FILE — does NOT modify any existing routes or code.
// Plugged into server.js with one line: app.use('/api', matchRoutes)
//
// Adds ONE new endpoint:
//   GET /api/match-users?email=user@example.com&top_n=10
//
// What it does:
//   1. Loads the requesting user from MongoDB
//   2. Loads all other users from MongoDB
//   3. Sends both to the Python ML service at http://localhost:5001/match
//   4. Returns AI-ranked matches back to the frontend
//
// The existing GET /api/auth/matches still works exactly as before.
// This is purely additive.

import express from 'express';
import User    from '../models/User.js';

const router = express.Router();

// ── Config ────────────────────────────────────────────────────────────────────

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:5001';
const ML_TIMEOUT_MS  = 15_000;   // 15 seconds — model can be slow on first request

// ── Helper: call Python ML service with timeout ───────────────────────────────

async function callMLService(endpoint, body) {
  const controller = new AbortController();
  const timer      = setTimeout(() => controller.abort(), ML_TIMEOUT_MS);

  try {
    const response = await fetch(`${ML_SERVICE_URL}${endpoint}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
      signal:  controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`ML service returned ${response.status}: ${text}`);
    }

    return await response.json();

  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      throw new Error('ML service timed out after 15 seconds');
    }
    throw err;
  }
}

// ── Route ─────────────────────────────────────────────────────────────────────

/**
 * GET /api/match-users?email=user@example.com&top_n=10
 *
 * Returns AI-ranked skill matches for the given user.
 *
 * Response:
 * {
 *   "matches": [
 *     {
 *       "_id":         "mongo_id",
 *       "email":       "priya@example.com",
 *       "name":        "Priya",
 *       "score":       87.4,
 *       "reasons":     ["Can teach you: Figma, Adobe XD"],
 *       "skillOverlap": ["Figma"],
 *       "youTeachThem": ["Python"],
 *       "avatar":      "...",
 *       "bio":         "...",
 *       "experience":  "intermediate",
 *       "availability":"Weekends",
 *       "skillsHave":  [...],
 *       "skillsWant":  [...]
 *     },
 *     ...
 *   ],
 *   "total_candidates": 15,
 *   "ai_powered": true
 * }
 *
 * Error fallback:
 * If the ML service is down, returns the existing keyword-based
 * matches so the app keeps working.
 */
router.get('/match-users', async (req, res) => {
  const { email, top_n = 10 } = req.query;

  if (!email) {
    return res.status(400).json({ message: 'email query parameter is required' });
  }

  try {
    // 1. Load the requesting user from DB
    const seeker = await User.findOne({ email }).lean();
    if (!seeker) {
      return res.status(404).json({ message: 'User not found' });
    }

    // 2. Load ALL other users (exclude the seeker)
    //    lean() returns plain JS objects — faster for read-only use
    const candidates = await User.find({ email: { $ne: email } }).lean();

    if (candidates.length === 0) {
      return res.json({ matches: [], total_candidates: 0, ai_powered: true });
    }

    // 3. Call the Python ML service
    const mlResult = await callMLService('/match', {
      seeker: {
        email:      seeker.email,
        skillsHave: seeker.skillsHave || [],
        skillsWant: seeker.skillsWant || [],
      },
      candidates: candidates.map(c => ({
        _id:          c._id.toString(),   // convert ObjectId → string for JSON
        email:        c.email,
        name:         c.name,
        avatar:       c.avatar,
        bio:          c.bio,
        experience:   c.experience,
        level:        c.level,
        availability: c.availability,
        skillsHave:   c.skillsHave || [],
        skillsWant:   c.skillsWant || [],
      })),
      top_n: parseInt(top_n),
    });

    // 4. Return ML results
    return res.json({
      matches:           mlResult.matches,
      total_candidates:  mlResult.total_candidates,
      seeker_email:      email,
      ai_powered:        true,
    });

  } catch (err) {
    console.error('[match-users] ML service error:', err.message);

    // ── Graceful fallback ───────────────────────────────────────────────────
    // If ML service is down, fall back to the existing keyword-based matching
    // so the app never breaks for the user.
    try {
      console.log('[match-users] Falling back to keyword matching...');
      const seeker = await User.findOne({ email }).lean();
      if (!seeker) return res.status(404).json({ message: 'User not found' });

      const keywordMatches = await User.find({
        email:      { $ne: email },
        skillsHave: { $in: seeker.skillsWant || [] },
      }).lean();

      const fallbackResults = keywordMatches.map(c => ({
        ...c,
        _id:          c._id.toString(),
        score:        null,              // null = not AI-scored
        reasons:      ['Keyword match (AI service offline)'],
        skillOverlap: (c.skillsHave || []).filter(s =>
          (seeker.skillsWant || []).map(w => w.toLowerCase()).includes(s.toLowerCase())
        ),
        youTeachThem: [],
      }));

      return res.json({
        matches:          fallbackResults.slice(0, parseInt(top_n)),
        total_candidates: keywordMatches.length,
        seeker_email:     email,
        ai_powered:       false,          // flag so frontend can show a notice
        error:            'AI matching temporarily unavailable — showing keyword matches',
      });

    } catch (fallbackErr) {
      console.error('[match-users] Fallback also failed:', fallbackErr.message);
      return res.status(500).json({
        message: 'Matching service unavailable',
        error:   err.message,
      });
    }
  }
});

export default router;
