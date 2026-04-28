/**
 * ScamLog Model (NEW FILE)
 * File: backend/models/ScamLog.js
 *
 * Tracks spam/scam messages for:
 * - Security monitoring
 * - Pattern analysis
 * - User flagging
 * - Admin dashboard
 */

const mongoose = require('mongoose');

// ============================================================================
// SCAM LOG SCHEMA
// ============================================================================

const scamLogSchema = new mongoose.Schema(
    {
        // ====================================================================
        // MESSAGE DETAILS
        // ====================================================================

        senderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
            description: 'ID of user who sent the suspicious message'
        },

        receiverId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: false,
            index: true,
            description: 'ID of user who received the message (if applicable)'
        },

        message: {
            type: String,
            required: true,
            maxlength: 5000,
            description: 'The flagged message content'
        },

        messageHash: {
            type: String,
            description: 'SHA256 hash of message (for deduplication)'
        },

        // ====================================================================
        // DETECTION RESULTS
        // ====================================================================

        confidence: {
            type: Number,
            required: true,
            min: 0,
            max: 1,
            description: 'Confidence score from ML service (0-1)'
        },

        riskLevel: {
            type: String,
            enum: ['low', 'medium', 'high'],
            required: true,
            description: 'Risk assessment: low, medium, or high'
        },

        detectionBreakdown: {
            type: {
                keywordRisk: {
                    type: Number,
                    min: 0,
                    max: 1,
                    description: 'Risk score from keyword analysis'
                },

                patternRisk: {
                    type: Number,
                    min: 0,
                    max: 1,
                    description: 'Risk score from pattern matching'
                },

                structureRisk: {
                    type: Number,
                    min: 0,
                    max: 1,
                    description: 'Risk score from message structure'
                },

                suspiciousKeywords: [String],
                detectedPatterns: [String]
            },
            description: 'Detailed breakdown of detection results'
        },

        // ====================================================================
        // ACTION TAKEN
        // ====================================================================

        action: {
            type: String,
            enum: ['flag_message', 'warn_user', 'monitor', 'allow'],
            description: 'Action taken by system'
        },

        wasBlocked: {
            type: Boolean,
            default: false,
            description: 'Was the message blocked from being sent'
        },

        // ====================================================================
        // METADATA
        // ====================================================================

        ipAddress: {
            type: String,
            description: 'IP address of sender (for IP-based blocking)'
        },

        userAgent: {
            type: String,
            description: 'Browser/client info of sender'
        },

        timestamp: {
            type: Date,
            default: Date.now,
            index: true,
            description: 'When the spam was detected'
        },

        // ====================================================================
        // ADMIN ACTIONS
        // ====================================================================

        reviewed: {
            type: Boolean,
            default: false,
            description: 'Has admin reviewed this log'
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Admin',
            description: 'Admin who reviewed this entry'
        },

        reviewedAt: {
            type: Date,
            description: 'When admin reviewed this entry'
        },

        adminNotes: {
            type: String,
            maxlength: 1000,
            description: 'Admin comments about this incident'
        },

        isFalsePositive: {
            type: Boolean,
            default: false,
            description: 'Was this flagged incorrectly'
        }
    },
    {
        timestamps: true,
        collection: 'scam_logs'
    }
);

// ============================================================================
// INDEXES FOR PERFORMANCE
// ============================================================================

scamLogSchema.index({ senderId: 1, timestamp: -1 }); // Find spam by user
scamLogSchema.index({ riskLevel: 1 }); // Filter by risk
scamLogSchema.index({ timestamp: -1 }); // Most recent
scamLogSchema.index({ reviewed: 1 }); // Unreviewed items
scamLogSchema.index({ confidence: -1 }); // High confidence first

// ============================================================================
// VIRTUALS
// ============================================================================

/**
 * Days since detection
 */
scamLogSchema.virtual('daysSinceDetection').get(function() {
    const now = new Date();
    const ms = now - this.timestamp;
    return Math.floor(ms / (1000 * 60 * 60 * 24));
});

/**
 * Human-readable timestamp
 */
scamLogSchema.virtual('timeAgo').get(function() {
    const seconds = Math.floor((new Date() - this.timestamp) / 1000);

    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
});

// ============================================================================
// METHODS
// ============================================================================

/**
 * Mark as reviewed by admin
 */
scamLogSchema.methods.markAsReviewed = async function(adminId, notes = '') {
    this.reviewed = true;
    this.reviewedBy = adminId;
    this.reviewedAt = new Date();
    this.adminNotes = notes;
    return await this.save();
};

/**
 * Mark as false positive
 */
scamLogSchema.methods.markAsFalsePositive = async function(adminId, notes = '') {
    this.isFalsePositive = true;
    return await this.markAsReviewed(adminId, notes);
};

/**
 * Get severity color for UI
 */
scamLogSchema.methods.getSeverityColor = function() {
    switch (this.riskLevel) {
        case 'high':
            return '#ff4444';
        case 'medium':
            return '#ffaa00';
        case 'low':
            return '#ffdd00';
        default:
            return '#cccccc';
    }
};

/**
 * Get readable action description
 */
scamLogSchema.methods.getActionDescription = function() {
    const actions = {
        flag_message: '🚫 Message Blocked',
        warn_user: '⚠️ User Warning',
        monitor: '👁️ Monitoring',
        allow: '✅ Allowed'
    };

    return actions[this.action] || 'Unknown';
};

// ============================================================================
// STATICS
// ============================================================================

/**
 * Get recent spam statistics
 */
scamLogSchema.statics.getRecentStats = async function(hours = 24) {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    const stats = await this.aggregate([
        { $match: { timestamp: { $gte: since } } },
        {
            $group: {
                _id: '$riskLevel',
                count: { $sum: 1 },
                avgConfidence: { $avg: '$confidence' }
            }
        }
    ]);

    return stats;
};

/**
 * Get top spam senders
 */
scamLogSchema.statics.getTopSpammers = async function(limit = 10) {
    return await this.aggregate([
        {
            $group: {
                _id: '$senderId',
                spamCount: { $sum: 1 },
                avgConfidence: { $avg: '$confidence' },
                maxRisk: { $max: { $literal: '$riskLevel' } }
            }
        },
        { $sort: { spamCount: -1 } },
        { $limit: limit },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } }
    ]);
};

/**
 * Flag user if spam threshold exceeded
 */
scamLogSchema.statics.checkAndFlagUser = async function(userId, threshold = 3) {
    const User = require('./User');
    const spamCount = await this.countDocuments({
        senderId: userId,
        riskLevel: 'high',
        timestamp: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
    });

    if (spamCount >= threshold) {
        const user = await User.findById(userId);
        if (user) {
            await user.flagForSuspicion(`${spamCount} high-risk messages in 7 days`);
            return true;
        }
    }

    return false;
};

// ============================================================================
// CREATE MODEL AND EXPORT
// ============================================================================

module.exports = mongoose.model('ScamLog', scamLogSchema);

// ============================================================================
// USAGE EXAMPLES
// ============================================================================

/*
// Create a spam log entry:
const log = await ScamLog.create({
    senderId: user1._id,
    receiverId: user2._id,
    message: "Send me money",
    confidence: 0.92,
    riskLevel: "high",
    action: "flag_message",
    ipAddress: req.ip
});

// Get recent stats:
const stats = await ScamLog.getRecentStats(24); // Last 24 hours

// Get top spammers:
const spammers = await ScamLog.getTopSpammers(10);

// Mark as reviewed:
await log.markAsReviewed(adminId, "False positive - legitimate exchange");

// Check and flag user if needed:
const wasFlagged = await ScamLog.checkAndFlagUser(userId, 3);
*/
