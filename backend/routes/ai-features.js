/**
 * AI Features Routes (NEW FILE)
 * Add to: backend/routes/ai-features.js
 *
 * Provides:
 * - POST /api/hybrid-match → Get AI-powered user matches
 * - GET /api/trust-score/:userId → Get user trust score
 * - POST /api/check-scam → Detect spam messages
 *
 * Integration: Calls Python ML microservice
 */

const express = require('express');
const axios = require('axios');
const router = express.Router();

// ============================================================================
// CONFIGURATION
// ============================================================================

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:5000';
const ML_TIMEOUT = 5000; // 5 second timeout

console.log(`🔗 ML Service URL: ${ML_SERVICE_URL}`);

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Call ML microservice with error handling
 */
async function callMLService(endpoint, data) {
    try {
        const response = await axios.post(
            `${ML_SERVICE_URL}${endpoint}`,
            data,
            { timeout: ML_TIMEOUT }
        );
        return { success: true, data: response.data };
    } catch (error) {
        console.error(`❌ ML Service Error (${endpoint}):`, error.message);
        return {
            success: false,
            error: error.message,
            endpoint: endpoint
        };
    }
}

/**
 * Format user data for ML service
 */
function formatUserForML(user) {
    return {
        id: user._id.toString(),
        skills: user.skills || [],
        trust_score: user.trustScore || 0.5,
        profile: {
            name: user.name,
            exchanges: user.exchanges?.length || 0
        }
    };
}

// ============================================================================
// API 1: HYBRID MATCHING
// ============================================================================

/**
 * POST /api/hybrid-match
 * Get AI-powered user matches combining multiple signals
 *
 * REQUEST BODY:
 * {
 *   "userId": "user_id",
 *   "targetSkills": ["Python", "React"],
 *   "limit": 10
 * }
 *
 * RESPONSE:
 * {
 *   "status": "success",
 *   "matches": [
 *     {
 *       "user": {...},
 *       "score": 0.87,
 *       "reason": "⭐ Excellent match"
 *     }
 *   ]
 * }
 */
router.post('/hybrid-match', async (req, res) => {
    try {
        const { userId, targetSkills, limit = 10 } = req.body;

        // Validate input
        if (!userId || !targetSkills || !Array.isArray(targetSkills)) {
            return res.status(400).json({
                error: 'Invalid input',
                required: ['userId', 'targetSkills (array)']
            });
        }

        // Get user from database
        const User = require('../models/User');
        const currentUser = await User.findById(userId);

        if (!currentUser) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get candidate users (simple query - customize based on your logic)
        const candidates = await User.find({
            _id: { $ne: userId },
            skills: { $in: targetSkills }
        })
            .limit(limit * 2) // Get 2x to account for filtering
            .select('_id name skills trustScore exchanges');

        if (candidates.length === 0) {
            return res.json({
                status: 'success',
                matches: [],
                message: 'No matching users found'
            });
        }

        // Prepare data for ML service
        const mlRequest = {
            user_id: userId,
            target_skills: targetSkills,
            user_history: {
                messages: currentUser.messagesSent?.length || 0,
                connections: currentUser.connections?.length || 0
            },
            candidates: candidates.map(formatUserForML)
        };

        // Call ML service
        const mlResult = await callMLService('/hybrid-match', mlRequest);

        if (!mlResult.success) {
            return res.status(503).json({
                error: 'ML service unavailable',
                fallback: 'Using basic matching'
            });
        }

        // Enrich results with full user data
        const enrichedMatches = mlResult.data.data.scores.slice(0, limit).map(score => {
            const user = candidates.find(c => c._id.toString() === score.candidate_id);
            return {
                user: {
                    id: user._id,
                    name: user.name,
                    skills: user.skills,
                    trustScore: user.trustScore
                },
                score: score.score,
                breakdown: score.breakdown,
                reason: score.reason
            };
        });

        res.json({
            status: 'success',
            matches: enrichedMatches,
            totalMatches: enrichedMatches.length,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Hybrid match error:', error);
        res.status(500).json({
            error: 'Failed to calculate matches',
            message: error.message
        });
    }
});

// ============================================================================
// API 2: TRUST SCORE
// ============================================================================

/**
 * GET /api/trust-score/:userId
 * Get trust score for a specific user
 *
 * RESPONSE:
 * {
 *   "status": "success",
 *   "trustScore": 0.87,
 *   "level": "Trusted ⭐⭐",
 *   "recommendation": "Safe to exchange"
 * }
 */
router.get('/trust-score/:userId', async (req, res) => {
    try {
        const { userId } = req.params;

        // Get user from database
        const User = require('../models/User');
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Calculate stats
        const completedExchanges = user.exchanges?.filter(e => e.status === 'completed').length || 0;
        const totalMessages = user.messagesSent?.length || 0;
        const receivedMessages = user.messagesReceived?.length || 0;
        const responseRate = totalMessages > 0 ? Math.min(1, (receivedMessages / totalMessages)) : 0.5;
        const acceptanceRate = user.stats?.acceptanceRate || 0.5;
        const activeDays = calculateActiveDays(user.createdAt);

        // Prepare data for ML service
        const mlRequest = {
            user_id: userId,
            successful_exchanges: completedExchanges,
            response_rate: Math.max(0, Math.min(1, responseRate)),
            acceptance_rate: Math.max(0, Math.min(1, acceptanceRate)),
            activity_days: activeDays
        };

        // Call ML service
        const mlResult = await callMLService('/trust-score', mlRequest);

        if (!mlResult.success) {
            // Return cached trust score if ML service fails
            return res.status(503).json({
                error: 'ML service unavailable',
                trustScore: user.trustScore || 0.5,
                level: user.trustLevel || 'Unknown'
            });
        }

        // Update user with new trust score
        user.trustScore = mlResult.data.data.trust_score;
        user.trustLevel = mlResult.data.data.level;
        await user.save();

        res.json({
            status: 'success',
            userId: userId,
            trustScore: mlResult.data.data.trust_score,
            level: mlResult.data.data.level,
            percentage: mlResult.data.data.percentage,
            factors: mlResult.data.data.factors,
            recommendation: mlResult.data.data.recommendation,
            riskLevel: mlResult.data.data.risk_level
        });

    } catch (error) {
        console.error('Trust score error:', error);
        res.status(500).json({
            error: 'Failed to calculate trust score',
            message: error.message
        });
    }
});

// ============================================================================
// API 3: SCAM DETECTION
// ============================================================================

/**
 * POST /api/check-scam
 * Check if a message is spam/scam
 *
 * REQUEST BODY:
 * {
 *   "message": "Send me money via PayPal",
 *   "senderId": "user_123",
 *   "receiverId": "user_456"
 * }
 *
 * RESPONSE:
 * {
 *   "status": "success",
 *   "isSpam": true,
 *   "confidence": 0.92,
 *   "riskLevel": "high",
 *   "reason": "⚠️ High risk of fraudulent activity"
 * }
 */
router.post('/check-scam', async (req, res) => {
    try {
        const { message, senderId, receiverId } = req.body;

        // Validate input
        if (!message || !senderId || !receiverId) {
            return res.status(400).json({
                error: 'Invalid input',
                required: ['message', 'senderId', 'receiverId']
            });
        }

        // Prepare data for ML service
        const mlRequest = {
            message: message,
            sender_id: senderId,
            receiver_id: receiverId
        };

        // Call ML service
        const mlResult = await callMLService('/detect-scam', mlRequest);

        if (!mlResult.success) {
            return res.status(503).json({
                error: 'ML service unavailable',
                isSpam: false,
                fallback: true
            });
        }

        const detection = mlResult.data.data;

        // Log if spam detected
        if (detection.is_spam) {
            const ScamLog = require('../models/ScamLog');
            await ScamLog.create({
                senderId,
                receiverId,
                message,
                confidence: detection.confidence,
                riskLevel: detection.risk_level,
                timestamp: new Date()
            });

            console.warn(`⚠️ Spam detected: ${detection.confidence * 100}% confidence`);
        }

        res.json({
            status: 'success',
            isSpam: detection.is_spam,
            confidence: detection.confidence,
            riskLevel: detection.risk_level,
            reason: detection.reason,
            action: detection.action
        });

    } catch (error) {
        console.error('Scam detection error:', error);
        res.status(500).json({
            error: 'Failed to check message',
            message: error.message
        });
    }
});

// ============================================================================
// API 4: ML SERVICE HEALTH CHECK
// ============================================================================

/**
 * GET /api/ml-health
 * Check if ML microservice is running
 */
router.get('/ml-health', async (req, res) => {
    try {
        const response = await axios.get(
            `${ML_SERVICE_URL}/health`,
            { timeout: 2000 }
        );

        res.json({
            status: 'healthy',
            mlService: response.data,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            error: 'ML service not responding',
            message: error.message
        });
    }
});

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Calculate how many days a user has been active
 */
function calculateActiveDays(createdAt) {
    if (!createdAt) return 0;
    const now = new Date();
    const created = new Date(createdAt);
    const days = Math.floor((now - created) / (1000 * 60 * 60 * 24));
    return Math.min(days, 90); // Cap at 90 days for calculation
}

// ============================================================================
// EXPORT
// ============================================================================

module.exports = router;
