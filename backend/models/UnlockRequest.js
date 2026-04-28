import mongoose from 'mongoose';

const unlockRequestSchema = new mongoose.Schema(
  {
    requesterEmail: {
      type: String,
      required: true,
      lowercase: true
    },

    requesterName: {
      type: String,
      required: true
    },

    requesterAvatar: {
      type: String,
      default: null
    },

    recipientEmail: {
      type: String,
      required: true,
      lowercase: true
    },

    recipientName: {
      type: String,
      required: true
    },

    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected'],
      default: 'pending'
    },

    message: {
      type: String,
      default: null
    },

    respondedAt: {
      type: Date,
      default: null
    },

    createdAt: {
      type: Date,
      default: Date.now
    },

    updatedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

unlockRequestSchema.index({ requesterEmail: 1, recipientEmail: 1, status: 1 });
unlockRequestSchema.index({ recipientEmail: 1, status: 1 });

export default mongoose.model('UnlockRequest', unlockRequestSchema);