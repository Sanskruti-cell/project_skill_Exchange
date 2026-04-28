// backend/models/Message.js
import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    chatId: {
      type:     String,
      required: [true, 'Chat ID is required'],
      index:    true,
    },

    senderId: {
      type:     String,
      required: [true, 'Sender ID is required'],
      index:    true,
    },

    senderName: {
      type:    String,
      default: 'Anonymous',
    },

    senderAvatar: {
      type:    String,
      default: null,
    },

    receiverId: {
      type:     String,
      required: [true, 'Receiver ID is required'],
      index:    true,
    },

    receiverName: {
      type:    String,
      default: 'Anonymous',
    },

    text: {
      type:     String,
      required: [true, 'Message text is required'],
    },

    read: {
      type:    Boolean,
      default: false,
      index:   true,
    },

    messageCountInChat: {
      type:    Number,
      default: null,
    },

    timestamp: {
      type:    Date,
      default: Date.now,
      index:   true,
    },

    deletedAt: {
      type:    Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Compound indexes for efficient queries
messageSchema.index({ chatId: 1, timestamp: -1 });
messageSchema.index({ senderId: 1, receiverId: 1, timestamp: -1 });
messageSchema.index({ chatId: 1, receiverId: 1, read: 1 });
// ✅ FIX: Removed the expireAfterSeconds TTL index from the original version —
//   that would have silently deleted ALL messages after 30 days, breaking the
//   3-message limit counter and chat history. Remove it from your DB too:
//   db.messages.dropIndex("createdAt_1")

// ─────────────────────────────────────────────────────────────────────────────
// Static helpers
// ─────────────────────────────────────────────────────────────────────────────

// ✅ FIX 6: Use single underscore '_' to match Chat.jsx chatId() function.
//   Chat.jsx does: [a, b].sort().join('_')
//   The original version used '__' (double underscore) — that mismatch means
//   getChatId() would produce a different string than the frontend, so
//   countDocuments() in canUserChat() would always return 0 and never block.
messageSchema.statics.getChatId = function (email1, email2) {
  return [email1, email2].sort().join('_');
};

messageSchema.statics.getMessageCount = async function (email1, email2) {
  try {
    const cid   = this.getChatId(email1, email2);
    const count = await this.countDocuments({ chatId: cid, deletedAt: null });
    return count;
  } catch (err) {
    console.error('Error counting messages:', err);
    return 0;
  }
};

messageSchema.statics.getSenderMessageCount = async function (chatId, senderEmail) {
  try {
    const count = await this.countDocuments({
      chatId,
      senderId:  senderEmail,
      deletedAt: null,
    });
    return count;
  } catch (err) {
    console.error('Error counting sender messages:', err);
    return 0;
  }
};

messageSchema.statics.getUnreadCount = async function (chatId, receiverId) {
  try {
    const count = await this.countDocuments({
      chatId,
      receiverId,
      read:      false,
      deletedAt: null,
    });
    return count;
  } catch (err) {
    console.error('Error counting unread:', err);
    return 0;
  }
};

messageSchema.statics.markChatAsRead = async function (chatId, receiverId) {
  try {
    return await this.updateMany(
      { chatId, receiverId, read: false, deletedAt: null },
      { $set: { read: true } }
    );
  } catch (err) {
    console.error('Error marking as read:', err);
    return null;
  }
};

// Instance method: soft delete
messageSchema.methods.softDelete = async function () {
  this.deletedAt = new Date();
  return await this.save();
};

// Query helper: exclude soft-deleted messages
messageSchema.query.notDeleted = function () {
  return this.where({ deletedAt: null });
};

export default mongoose.model('Message', messageSchema);
