import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Please provide a name'],
            trim: true,
            maxlength: 50
        },

        email: {
            type: String,
            required: [true, 'Please provide an email'],
            unique: true,
            lowercase: true,
            match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
        },

        password: {
            type: String,
            minlength: 6,
            select: false
        },

        phone: {
            type: String,
            trim: true
        },

        location: {
            type: String,
            trim: true
        },

        avatar: {
            type: String,
            default: null
        },

        bio: {
            type: String,
            maxlength: 500
        },

        skills: [
            {
                skillName: {
                    type: String,
                    required: true
                },
                level: {
                    type: String,
                    enum: ['Beginner', 'Intermediate', 'Advanced', 'Expert'],
                    default: 'Beginner'
                },
                yearsOfExperience: {
                    type: Number,
                    default: 0
                },
                description: String,
                createdAt: {
                    type: Date,
                    default: Date.now
                }
            }
        ],

        exchanges: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Exchange'
            }
        ],

        connections: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User'
            }
        ],

        messagesSent: {
            type: Number,
            default: 0
        },

        messagesReceived: {
            type: Number,
            default: 0
        },

        isNewUser: {
            type: Boolean,
            default: true
        },

        onboardingCompleted: {
            type: Boolean,
            default: false
        },

        skillsHave: {
            type: [String],
            default: []
        },

        skillsWant: {
            type: [String],
            default: []
        },

        authMethod: {
            type: String,
            enum: ['email', 'google'],
            default: 'email'
        },

        googleId: {
            type: String,
            default: null
        },

        backupPassword: {
            type: String,
            select: false,
            default: null
        },

        hasBackupPassword: {
            type: Boolean,
            default: false
        },

        trustScore: {
            type: Number,
            default: 0.5,
            min: 0,
            max: 1
        },

        trustLevel: {
            type: String,
            default: 'New User 👤',
            enum: ['New User 👤', 'Neutral ⭐', 'Trusted ⭐⭐', 'Highly Trusted ⭐⭐⭐']
        },

        stats: {
            type: {
                responseRate:       { type: Number, default: 0.5, min: 0, max: 1 },
                acceptanceRate:     { type: Number, default: 0.5, min: 0, max: 1 },
                activeDays:         { type: Number, default: 0 },
                completedExchanges: { type: Number, default: 0 },
                flaggedMessages:    { type: Number, default: 0 },
                lastTrustUpdate:    { type: Date,   default: Date.now }
            },
            default: {
                responseRate: 0.5,
                acceptanceRate: 0.5,
                activeDays: 0,
                completedExchanges: 0,
                flaggedMessages: 0,
                lastTrustUpdate: new Date()
            }
        },

        securityStatus: {
            type: {
                isFlagged:   { type: Boolean, default: false },
                flagReason:  { type: String },
                flaggedAt:   { type: Date },
                totalFlags:  { type: Number, default: 0 }
            },
            default: { isFlagged: false, totalFlags: 0 }
        },

        rating: {
            type: Number,
            default: null,
            min: 0,
            max: 5
        },

        unlockedProfiles: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User'
            }
        ],

        reviews: [
            {
                reviewerName: String,
                reviewerEmail: String,
                reviewerAvatar: String,
                rating: {
                    type: Number,
                    min: 1,
                    max: 5
                },
                comment: String,
                skill: String,
                createdAt: {
                    type: Date,
                    default: Date.now
                }
            }
        ],

        endorsements: [
            {
                skill: String,
                endorsedBy: String,
                endorsedByAvatar: String,
                createdAt: {
                    type: Date,
                    default: Date.now
                }
            }
        ],

        unlockedWith: [
            {
                type: String,
                lowercase: true
            }
        ],

        isVerified: { type: Boolean, default: false },
        isActive:   { type: Boolean, default: true },
        isBlocked:  { type: Boolean, default: false },

        createdAt:  { type: Date, default: Date.now },
        updatedAt:  { type: Date, default: Date.now },
        lastLogin:  { type: Date, default: null }
    },
    {
        timestamps: true
    }
);

userSchema.index({ email: 1 });
userSchema.index({ trustScore: -1 });
userSchema.index({ rating: -1 });
userSchema.index({ 'stats.completedExchanges': -1 });
userSchema.index({ 'securityStatus.isFlagged': 1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ isActive: 1, isBlocked: 1 });

userSchema.pre('save', async function (next) {
    if (!this.isModified('password') || !this.password) {
        return next();
    }

    try {
        console.log('🔒 Pre-save hook: hashing password for', this.email);
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.methods.getTrustBadge = function () {
    const score = this.trustScore || 0.5;
    if (score >= 0.85) return '🏆 Elite';
    if (score >= 0.70) return '✅ Trusted';
    if (score >= 0.50) return '👤 Neutral';
    return '📍 New';
};

userSchema.methods.updateTrustStats = async function (statsUpdate) {
    if (statsUpdate.responseRate !== undefined)
        this.stats.responseRate = Math.min(1, Math.max(0, statsUpdate.responseRate));
    if (statsUpdate.acceptanceRate !== undefined)
        this.stats.acceptanceRate = Math.min(1, Math.max(0, statsUpdate.acceptanceRate));
    if (statsUpdate.activeDays !== undefined)
        this.stats.activeDays = statsUpdate.activeDays;
    if (statsUpdate.completedExchanges !== undefined)
        this.stats.completedExchanges = statsUpdate.completedExchanges;
    this.stats.lastTrustUpdate = new Date();
    return await this.save();
};

userSchema.methods.flagForSuspicion = async function (reason) {
    this.securityStatus = {
        isFlagged: true,
        flagReason: reason,
        flaggedAt: new Date(),
        totalFlags: (this.securityStatus?.totalFlags || 0) + 1
    };
    console.warn(`⚠️ User flagged: ${this._id} - ${reason}`);
    return await this.save();
};

userSchema.methods.unflag = async function () {
    this.securityStatus.isFlagged = false;
    return await this.save();
};

userSchema.methods.getRiskLevel = function () {
    const score = this.trustScore || 0.5;
    if (score > 0.75) return 'LOW';
    if (score > 0.50) return 'MEDIUM';
    return 'HIGH';
};

userSchema.methods.getPublicProfile = function () {
    return {
        id: this._id,
        name: this.name,
        location: this.location,
        avatar: this.avatar,
        bio: this.bio,
        skills: this.skills,
        trustScore: this.trustScore,
        trustLevel: this.trustLevel,
        trustBadge: this.getTrustBadge(),
        rating: this.rating,
        stats: {
            completedExchanges: this.stats.completedExchanges,
            responseRate: this.stats.responseRate,
            acceptanceRate: this.stats.acceptanceRate
        },
        isActive: this.isActive,
        createdAt: this.createdAt
    };
};

userSchema.methods.incrementMessagesSent = async function () {
    this.messagesSent = (this.messagesSent || 0) + 1;
    return await this.save();
};

userSchema.methods.incrementMessagesReceived = async function () {
    this.messagesReceived = (this.messagesReceived || 0) + 1;
    return await this.save();
};

userSchema.methods.addSkill = async function (skillData) {
    this.skills.push(skillData);
    return await this.save();
};

userSchema.methods.removeSkill = async function (skillName) {
    this.skills = this.skills.filter(s => s.skillName !== skillName);
    return await this.save();
};

userSchema.methods.addConnection = async function (userId) {
    if (!this.connections.includes(userId)) {
        this.connections.push(userId);
        return await this.save();
    }
    return this;
};

userSchema.methods.updateLastLogin = async function () {
    this.lastLogin = new Date();
    return await this.save();
};

userSchema.statics.getTopTrustedUsers = async function (limit = 10) {
    return await this.find({ isActive: true, isBlocked: false })
        .sort({ trustScore: -1 })
        .limit(limit)
        .select('-password');
};

userSchema.statics.getPremiumUsers = async function (limit = 10) {
    return await this.find({ rating: { $gt: 3 }, isActive: true, isBlocked: false })
        .sort({ rating: -1 })
        .limit(limit)
        .select('-password');
};

userSchema.statics.getFlaggedUsers = async function () {
    return await this.find({ 'securityStatus.isFlagged': true })
        .select('name email trustScore securityStatus');
};

userSchema.statics.getNewUsers = async function (days = 7) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return await this.find({ createdAt: { $gte: date }, isActive: true })
        .sort({ createdAt: -1 });
};

userSchema.statics.searchUsers = async function (searchTerm) {
    return await this.find({
        $or: [
            { name:  { $regex: searchTerm, $options: 'i' } },
            { email: { $regex: searchTerm, $options: 'i' } }
        ],
        isActive: true,
        isBlocked: false
    }).select('-password');
};

userSchema.virtual('accountAgeInDays').get(function () {
    return Math.floor((new Date() - new Date(this.createdAt)) / (1000 * 60 * 60 * 24));
});

userSchema.virtual('daysSinceLastLogin').get(function () {
    if (!this.lastLogin) return 'Never logged in';
    const days = Math.floor((new Date() - new Date(this.lastLogin)) / (1000 * 60 * 60 * 24));
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return `${days} days ago`;
});

userSchema.virtual('interactionScore').get(function () {
    return (this.messagesSent || 0) + (this.messagesReceived || 0) + (this.connections?.length || 0);
});

userSchema.virtual('isPremium').get(function () {
    return (this.rating || 0) > 3;
});

export default mongoose.model('User', userSchema);
