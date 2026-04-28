import express from 'express';
import RankSnapshot from '../models/RankSnapshot.js';

const router = express.Router();

// ── Helper: fetch current leaderboard ─────────────────────────────────────
async function fetchCurrentLeaderboard(filter = 'alltime', by = 'score') {
  const port = process.env.PORT || 8000;
  const res  = await fetch(`http://localhost:${port}/api/leaderboard?filter=${filter}&by=${by}&limit=100`);
  const data = await res.json();
  return data.leaderboard || [];
}

// ── POST /api/leaderboard/snapshot  (called by cron every hour) ───────────
router.post('/snapshot', async (req, res) => {
  try {
    const { adminSecret, filter = 'alltime', by = 'score' } = req.body;
    if (adminSecret !== process.env.ADMIN_SECRET) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const leaders = await fetchCurrentLeaderboard(filter, by);
    const now     = new Date();

    const docs = leaders.map((u, idx) => ({
      email:     u.email,
      rank:      idx + 1,
      score:     u.score,
      filter,
      by,
      snappedAt: now,
    }));

    await RankSnapshot.insertMany(docs, { ordered: false });

    res.json({ success: true, message: `Snapshot saved for ${docs.length} users`, filter, by });

  } catch (err) {
    console.error('Snapshot error:', err);
    res.status(500).json({ success: false, message: 'Snapshot failed' });
  }
});

// ── GET /api/leaderboard/with-deltas?by=score&filter=alltime ──────────────
// Same as /api/leaderboard but adds real rankChange arrows (↑↓)
// Use this in Leaderboard.jsx for live rank-change arrows
router.get('/with-deltas', async (req, res) => {
  try {
    const { by = 'score', filter = 'alltime' } = req.query;

    const leaders = await fetchCurrentLeaderboard(filter, by);
    const emails  = leaders.map(l => l.email);
    const since   = new Date(Date.now() - 25 * 60 * 60 * 1000);

    const earliest = await RankSnapshot
      .find({ email: { $in: emails }, filter, by, snappedAt: { $gte: since } })
      .sort({ snappedAt: 1 })
      .lean();

    const prevRankMap = {};
    for (const snap of earliest) {
      if (!prevRankMap[snap.email]) prevRankMap[snap.email] = snap.rank;
    }

    const enriched = leaders.map((u, idx) => {
      const currentRank  = idx + 1;
      const previousRank = prevRankMap[u.email];
      const rankChange   = previousRank != null ? previousRank - currentRank : 0;
      return { ...u, rankChange };
    });

    res.json({ success: true, leaderboard: enriched, filter, by });

  } catch (err) {
    console.error('With-deltas error:', err);
    res.status(500).json({ success: false, message: 'Error fetching leaderboard with deltas' });
  }
});

// ── GET /api/leaderboard/rank-history/:email ──────────────────────────────
router.get('/rank-history/:email', async (req, res) => {
  try {
    const { email }                              = req.params;
    const { filter = 'alltime', by = 'score', days = 7 } = req.query;

    const since = new Date(Date.now() - parseInt(days) * 24 * 60 * 60 * 1000);

    const history = await RankSnapshot
      .find({ email, filter, by, snappedAt: { $gte: since } })
      .sort({ snappedAt: 1 })
      .select('rank score snappedAt -_id')
      .lean();

    res.json({ success: true, history, email });

  } catch (err) {
    console.error('Rank history error:', err);
    res.status(500).json({ success: false, message: 'Error fetching rank history' });
  }
});

export default router;
