/**
 * ML Integration Middleware (NEW FILE)
 * Add to: backend/middleware/ml-integration.js
 *
 * Provides:
 * - checkMLService: Verify ML service is running
 * - autoCheckMessage: Auto-scan messages for spam
 * - enrichUserWithTrust: Add trust score to user profiles
 */

const axios = require('axios');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:5000';

// ============================================================================
// MIDDLEWARE 1: CHECK ML SERVICE HEALTH
// ============================================================================

/**
 * Middleware: Check if ML service is running
 * Attaches req.mlServiceActive (boolean)
 *
 * Usage: app.use(checkMLService)
 */
const checkMLService = async (req, res, next) => {
    try {
        const response = await axios.get(
            `${ML_SERVICE_URL}/health`,
            { timeout: 2000 }
        );

        req.mlServiceActive = response.status === 200;
        req.mlServiceURL = ML_SERVICE_URL;

        if (req.mlServiceActive) {
            console.log('✅ ML Service is active');
        }
    } catch (error) {
        req.mlServiceActive = false;
        console.warn(`⚠️ ML Service unreachable: ${error.message}`);
    }

    next();
};

// ============================================================================
// MIDDLEWARE 2: AUTO-CHECK MESSAGES FOR SCAM
// ============================================================================

/**
 * Middleware: Auto-check messages for spam/scam
 * Only applies to routes with message body
 *
 * Usage: app.use('/api/messages', autoCheckMessage)
 *
 * If high-risk spam detected: Rejects with 422
 * If medium-risk: Attaches warning to request
 * If low-risk: Passes through
 */
const autoCheckMessage = async (req, res, next) => {
    // Only check if:
    // 1. ML service is active
    // 2. Request has a message body
    // 3. Request is POST/PUT

    if (!req.mlServiceActive || !req.body?.message || !['POST', 'PUT'].includes(req.method)) {
        return next();
    }

    try {
        const response = await axios.post(
            `${ML_SERVICE_URL}/detect-scam`,
            {
                message: req.body.message,
                sender_id: req.user?.id || req.body.senderId,
                receiver_id: req.body.receiverId
            },
            { timeout: 3000 }
        );

        const detection = response.data;

        // Attach spam check result to request
        req.scamCheck = {
            isSpam: detection.is_spam,
            confidence: detection.confidence,
            riskLevel: detection.risk_level,
            reason: detection.reason,
            action: detection.action
        };

        // Block if HIGH risk
        if (detection.risk_level === 'high') {
            console.warn(`🚫 Message blocked: ${detection.confidence * 100}% confidence`);

            return res.status(422).json({
                error: 'Message flagged as potentially harmful',
                reason: detection.reason,
                confidence: detection.confidence,
                suggestedAction: 'Please rephrase your message'
            });
        }

        // Warn if MEDIUM risk but allow
        if (detection.risk_level === 'medium') {
            console.warn(`⚠️ Suspicious message: ${detection.confidence * 100}% confidence`);
            // Message will go through, but frontend can show warning
        }

        next();

    } catch (error) {
        // Don't block if ML service fails - graceful degradation
        console.error(`⚠️ Scam check failed: ${error.message}`);
        req.scamCheck = null;
        next();
    }
};

// ============================================================================
// MIDDLEWARE 3: ENRICH USER PROFILE WITH TRUST SCORE
// ============================================================================

/**
 * Middleware: Add trust score to user when profile is fetched
 * Attaches trust data to req.user or the fetched user
 *
 * Usage: app.use(enrichUserWithTrust)
 *
 * Enriches with:
 * - trustScore (0-1)
 * - trustLevel (badge)
 * - recommendation
 */
const enrichUserWithTrust = async (req, res, next) => {
    // Only apply if:
    // 1. User is authenticated
    // 2. ML service is active

    if (!req.mlServiceActive || !req.user?.id) {
        return next();
    }

    try {
        // Call our backend API endpoint instead of ML directly
        // This ensures user data is up-to-date
        const response = await axios.get(
            `http://localhost:${process.env.PORT || 3000}/api/trust-score/${req.user.id}`
        );

        req.userTrustData = response.data;

    } catch (error) {
        // Silent fail - trust data is optional
        console.error(`⚠️ Trust enrichment failed: ${error.message}`);
    }

    next();
};

// ============================================================================
// MIDDLEWARE 4: SCAM LOG VIEWER (Admin only)
// ============================================================================

/**
 * Middleware: Track and log suspicious messages
 * Use for admin dashboard to see spam activity
 */
const logScamActivity = async (req, res, next) => {
    // This would be called after a message is created/updated
    // Logs to MongoDB for analysis

    if (req.scamCheck && req.scamCheck.isSpam) {
        try {
            const ScamLog = require('../models/ScamLog');

            await ScamLog.create({
                senderId: req.user?.id,
                receiverId: req.body?.receiverId,
                message: req.body?.message,
                confidence: req.scamCheck.confidence,
                riskLevel: req.scamCheck.riskLevel,
                ipAddress: req.ip,
                userAgent: req.get('user-agent'),
                timestamp: new Date()
            });

            console.log('📋 Spam activity logged');
        } catch (error) {
            console.error(`⚠️ Failed to log spam: ${error.message}`);
        }
    }

    next();
};

// ============================================================================
// UTILITY FUNCTION: Get ML Service Status
// ============================================================================

/**
 * Get comprehensive ML service status
 * Usage: const status = await getMLServiceStatus()
 */
async function getMLServiceStatus() {
    try {
        const response = await axios.get(
            `${ML_SERVICE_URL}/health`,
            { timeout: 2000 }
        );

        return {
            isActive: response.status === 200,
            version: response.data.version,
            features: response.data.features,
            uptime: response.data.uptime
        };
    } catch (error) {
        return {
            isActive: false,
            error: error.message
        };
    }
}

// ============================================================================
// EXPORT ALL MIDDLEWARE
// ============================================================================

module.exports = {
    checkMLService,
    autoCheckMessage,
    enrichUserWithTrust,
    logScamActivity,
    getMLServiceStatus
};
