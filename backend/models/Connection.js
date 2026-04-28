import mongoose from 'mongoose';

const connectionSchema = new mongoose.Schema({
    requesterEmail: { type: String, required: true, lowercase: true },
    receiverEmail:  { type: String, required: true, lowercase: true },
    status:         { type: String, default: 'accepted' },

    // ✅ FIX 9: both field names that server.js and authRoutes.js read
    freeLearningStatus:  { type: String, default: 'none', enum: ['none', 'pending', 'accepted', 'rejected'] },
    freeRequestStatus:   { type: String, default: 'none', enum: ['none', 'pending', 'accepted', 'rejected'] },

    freeRequesterName:   { type: String, default: null },
    freeRequesterAvatar: { type: String, default: null },

    createdAt: { type: Date, default: Date.now },
});

connectionSchema.index({ requesterEmail: 1, receiverEmail: 1 }, { unique: true });
connectionSchema.index({ requesterEmail: 1 });
connectionSchema.index({ receiverEmail: 1 });

export default mongoose.model('Connection', connectionSchema);