import express from 'express';
import User from '../models/User.js';
import Connection from '../models/Connection.js';

const router = express.Router();

// ── Badge computation ──────────────────────────────────────────────────────
function computeBadges(user, connectionCount) {
  const badges      = [];
  const exchanges   = user.exchanges    || 0;
  const rating      = user.rating       || 0;
  const skillsCount = (user.skills  || []).length;
  const reviewCount = (user.reviews || []).length;
  const connections = connectionCount   || 0;

  if (exchanges  >= 5)                       badges.push('top_mentor');
  if (rating >= 4.8 && reviewCount >= 3)     badges.push('five_star');
  if (skillsCount >= 10)                     badges.push('skill_master');
  if (connections >= 20)                     badges.push('connector');
  if ((user.score || 0) >= 100 && exchanges >= 2) badges.push('rising_star');

  if (user.createdAt) {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    if (new Date(user.createdAt) < sixMonthsAgo) badges.push('veteran');
  }

  return badges;
}

// ── GET /api/leaderboard?by=score&filter=alltime&limit=50 ──────────────────
router.get('/', async (req, res) => {
  try {
    const { by = 'score', filter = 'alltime', limit = 50 } = req.query;
    const parsedLimit = Math.min(parseInt(limit) || 50, 100);

    const pipeline = [];

    pipeline.push({
      $match: {
        isBanned: { $ne: true },
        isActive: { $ne: false },
      }
    });

    pipeline.push({
      $addFields: {
        skillsCount: { $size: { $ifNull: ['$skills',  []] } },
        reviewCount: { $size: { $ifNull: ['$reviews', []] } },
        avgRating:   { $ifNull: ['$rating', 0] },
        exchanges:   { $ifNull: ['$exchanges', 0] },
      }
    });

    pipeline.push({
      $addFields: {
        score: {
          $add: [
            { $multiply: ['$exchanges',   10] },
            { $multiply: ['$avgRating',   20] },
            { $multiply: ['$skillsCount',  5] },
          ]
        }
      }
    });

    // Abuse prevention: strip rating boost if no reviews
    pipeline.push({
      $addFields: {
        score: {
          $cond: {
            if:   { $and: [{ $gt: ['$avgRating', 0] }, { $eq: ['$reviewCount', 0] }] },
            then: { $multiply: ['$exchanges', 10] },
            else: '$score'
          }
        }
      }
    });

    const sortField = {
      score:     { score:       -1 },
      exchanges: { exchanges:   -1 },
      reviews:   { reviewCount: -1 },
      skills:    { skillsCount: -1 },
    }[by] || { score: -1 };

    pipeline.push({ $sort: sortField });
    pipeline.push({ $limit: parsedLimit });

    pipeline.push({
      $project: {
        _id:           1,
        name:          1,
        email:         1,
        avatar:        1,
        badges:        1,
        createdAt:     1,
        score:         1,
        exchanges:     1,
        reviewCount:   1,
        skillsCount:   1,
        avgRating:     1,
        isPremiumUser: 1,
      }
    });

    const users = await User.aggregate(pipeline);

    const enriched = await Promise.all(users.map(async (u) => {
      let connectionCount = 0;
      try {
        connectionCount = await Connection.countDocuments({
          $or: [{ requesterEmail: u.email }, { receiverEmail: u.email }],
          status: 'accepted',
        });
      } catch { /* non-fatal */ }

      const finalScore = Math.round((u.score || 0) + (connectionCount * 2));
      const badges     = u.badges?.length ? u.badges : computeBadges({ ...u, score: finalScore }, connectionCount);

      const levelName = (() => {
        if (finalScore >= 1000) return 'Legend';
        if (finalScore >= 500)  return 'Expert';
        if (finalScore >= 300)  return 'Pro';
        if (finalScore >= 150)  return 'Skilled';
        if (finalScore >= 50)   return 'Explorer';
        return 'Beginner';
      })();

      return {
        _id:         u._id,
        name:        u.name || 'Anonymous',
        email:       u.email,
        avatar:      u.avatar || null,
        level:       levelName,
        badges,
        score:       finalScore,
        value:       finalScore,
        exchanges:   u.exchanges    || 0,
        reviews:     u.reviewCount  || 0,
        skillsCount: u.skillsCount  || 0,
        connections: connectionCount,
        rating:      u.avgRating    || 0,
        isPremium:   u.isPremiumUser || false,
        rankChange:  0,
      };
    }));

    enriched.sort((a, b) => {
      if (by === 'exchanges') return b.exchanges   - a.exchanges;
      if (by === 'reviews')   return b.reviews     - a.reviews;
      if (by === 'skills')    return b.skillsCount - a.skillsCount;
      return b.score - a.score;
    });

    res.json({ success: true, leaderboard: enriched, filter, by });

  } catch (err) {
    console.error('Leaderboard error:', err);
    res.status(500).json({ success: false, message: 'Error fetching leaderboard' });
  }
});

// ── GET /api/leaderboard/my-rank?email=user@example.com ───────────────────
router.get('/my-rank', async (req, res) => {
  try {
    const { email, filter = 'alltime' } = req.query;
    if (!email) return res.status(400).json({ success: false, message: 'email required' });

    const port    = process.env.PORT || 8000;
    const fullRes = await fetch(`http://localhost:${port}/api/leaderboard?filter=${filter}&limit=100`);
    const data    = await fullRes.json();

    const list = data.leaderboard || [];
    const rank = list.findIndex(u => u.email === email) + 1;
    const me   = list.find(u => u.email === email);

    if (!me) return res.json({ success: true, rank: null, user: null });
    res.json({ success: true, rank, user: me, total: list.length });

  } catch (err) {
    console.error('My rank error:', err);
    res.status(500).json({ success: false, message: 'Error fetching rank' });
  }
});

// ── POST /api/leaderboard/recompute-badges  (admin/cron) ──────────────────
router.post('/recompute-badges', async (req, res) => {
  try {
    const { adminSecret } = req.body;
    if (adminSecret !== process.env.ADMIN_SECRET) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const users = await User.find({ isBanned: { $ne: true } }).select(
      'email exchanges rating reviews skills badges createdAt'
    );

    let updated = 0;
    for (const user of users) {
      const connectionCount = await Connection.countDocuments({
        $or: [{ requesterEmail: user.email }, { receiverEmail: user.email }],
        status: 'accepted',
      });
      const badges = computeBadges(user.toObject(), connectionCount);
      if (JSON.stringify(badges) !== JSON.stringify(user.badges || [])) {
        await User.updateOne({ _id: user._id }, { $set: { badges } });
        updated++;
      }
    }

    res.json({ success: true, message: `Recomputed badges for ${updated} users` });

  } catch (err) {
    console.error('Recompute badges error:', err);
    res.status(500).json({ success: false, message: 'Error recomputing badges' });
  }
});

export default router;
