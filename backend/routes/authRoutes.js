// backend/routes/authRoutes.js
import express from 'express';
import {
    signup, login, googleLogin, setBackupPassword,
    completeOnboarding, getUser, getMatches, updateProfile, unlockProfile
} from '../controllers/authController.js';
import { getReviews, createReview, deleteReview } from '../controllers/reviewController.js';
import * as forgotPassword from '../controllers/forgotPasswordController.js';
import { upgradeUser } from '../controllers/upgradeController.js';
import UnlockRequest from '../models/UnlockRequest.js';
import User from '../models/User.js';

const router = express.Router();

// ✅ FIX Bug 1: FREE_LIMIT was missing — referenced on line 593 but never declared
const FREE_LIMIT = 3;

// ── Auth ──────────────────────────────────────────────────────────────────────
router.post('/signup',              signup);
router.post('/login',               login);
router.post('/google-login',        googleLogin);
router.post('/set-backup-password', setBackupPassword);
router.post('/onboarding',          completeOnboarding);

// ── User ──────────────────────────────────────────────────────────────────────
router.get('/user',           getUser);
router.put('/update-profile', updateProfile);

// ── Matches ───────────────────────────────────────────────────────────────────
router.get('/matches', getMatches);

// ── Premium upgrade ───────────────────────────────────────────────────────────
router.post('/upgrade', async (req, res) => {
    try { await upgradeUser(req, res); }
    catch (err) { res.status(500).json({ success: false, message: 'Upgrade failed' }); }
});

// ✅ NEW: single endpoint that sets isPremiumUser:true AND unlocks the target profile
router.post('/premium/upgrade', async (req, res) => {
    try {
        const mongoose = (await import('mongoose')).default;
        const { userEmail, targetProfileId } = req.body;
        if (!userEmail) return res.status(400).json({ success: false, message: 'userEmail required' });

        const ue = userEmail.toLowerCase();

        const updatedUser = await User.findOneAndUpdate(
            { email: ue },
            { $set: { isPremiumUser: true } },
            { new: true, select: '-password -backupPassword' }
        );
        if (!updatedUser) return res.status(404).json({ success: false, message: 'User not found' });

        if (targetProfileId) {
            let targetUser = null;
            if (mongoose.Types.ObjectId.isValid(targetProfileId)) {
                targetUser = await User.findById(targetProfileId).select('email');
            }
            if (!targetUser) {
                targetUser = await User.findOne({ email: targetProfileId.toLowerCase() }).select('email');
            }
            if (targetUser) {
                const te = targetUser.email;
                await User.updateOne({ email: ue }, { $addToSet: { unlockedWith: te } });
                await User.updateOne({ email: te }, { $addToSet: { unlockedWith: ue } });

                // Upsert accepted UnlockRequest so /unlock/check returns isUnlocked:true
                await UnlockRequest.findOneAndUpdate(
                    { requesterEmail: ue, recipientEmail: te },
                    { requesterEmail: ue, requesterName: updatedUser.name || ue, recipientEmail: te, recipientName: '', status: 'accepted', respondedAt: new Date() },
                    { upsert: true, new: true }
                );

                if (req.io) {
                    req.io.to(ue).emit('chat_unlocked', { unlockedBy: ue, message: 'Chat unlocked via premium upgrade!' });
                    req.io.to(te).emit('chat_unlocked', { unlockedBy: ue, message: 'Someone unlocked your chat!' });
                }
            }
        }

        const userObj = { ...updatedUser.toObject(), isPremium: true, isPremiumUser: true };
        res.json({ success: true, message: 'Premium activated', user: userObj });
    } catch (err) {
        console.error('Premium upgrade error:', err);
        res.status(500).json({ success: false, message: 'Error activating premium' });
    }
});

router.post('/premium/unlock', async (req, res) => {
    try { await unlockProfile(req, res); }
    catch (err) { res.status(500).json({ success: false, message: 'Unlock failed' }); }
});

// ── Reviews ───────────────────────────────────────────────────────────────────
router.get('/reviews/:userId', getReviews);
router.post('/reviews',        createReview);
router.post('/reviews/delete', deleteReview);

// ── User by ID ────────────────────────────────────────────────────────────────
router.get('/user-by-id', async (req, res) => {
    try {
        const { id } = req.query;
        const user = await User.findById(id).select('-password -backupPassword');
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });
        // ✅ FIX 5: include isPremiumUser in response so UserProfile.jsx can read it
        const obj = user.toObject({ virtuals: true });
        res.json({ success: true, user: obj });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error fetching user' });
    }
});

// ── Live Classes ──────────────────────────────────────────────────────────────
router.get('/live-classes', async (req, res) => {
    try {
        const LiveClass = (await import('../models/LiveClass.js')).default;
        const classes   = await LiveClass.find().sort({ date: 1 });
        res.json({ success: true, classes });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error fetching classes' });
    }
});

router.post('/live-classes', async (req, res) => {
    try {
        const { title, description, skill, date, time, duration, maxCapacity, meetLink, hostEmail, hostName, hostAvatar } = req.body;
        const LiveClass = (await import('../models/LiveClass.js')).default;
        const newClass  = await LiveClass.create({
            title, description, skill, date, time, duration,
            maxCapacity, meetLink, hostEmail, hostName, hostAvatar,
            enrolledUsers: [hostEmail], enrolledCount: 1,
        });
        res.json({ success: true, message: 'Class created', class: newClass });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error creating class', error: err.message });
    }
});

router.post('/live-classes/join', async (req, res) => {
    try {
        const { classId, userEmail } = req.body;
        const LiveClass  = (await import('../models/LiveClass.js')).default;
        const liveClass  = await LiveClass.findByIdAndUpdate(
            classId,
            { $addToSet: { enrolledUsers: userEmail }, $inc: { enrolledCount: 1 } },
            { new: true }
        );
        if (!liveClass) return res.status(404).json({ success: false, message: 'Class not found' });
        res.json({ success: true, message: 'Joined successfully', class: liveClass });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error joining class' });
    }
});

router.delete('/live-classes/:id', async (req, res) => {
    try {
        const LiveClass = (await import('../models/LiveClass.js')).default;
        await LiveClass.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Class cancelled' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error cancelling class' });
    }
});

// ── Connections ───────────────────────────────────────────────────────────────
router.get('/connections', async (req, res) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ success: false, message: 'email required' });
        const Connection = (await import('../models/Connection.js')).default;
        const e = email.toLowerCase();

        const connections = await Connection.find({
            $or: [{ requesterEmail: e }, { receiverEmail: e }],
            status: 'accepted',
        });

        // Build unlockedWith from accepted connections + UnlockRequest + User.unlockedWith
        const unlockedWith = [];
        for (const conn of connections) {
            const other = conn.requesterEmail === e ? conn.receiverEmail : conn.requesterEmail;
            if (!unlockedWith.includes(other)) unlockedWith.push(other);
            if ((conn.freeRequestStatus === 'accepted' || conn.freeLearningStatus === 'accepted') && !unlockedWith.includes(other)) {
                unlockedWith.push(other);
            }
        }

        const unlockReqs = await UnlockRequest.find({
            $or: [{ requesterEmail: e, status: 'accepted' }, { recipientEmail: e, status: 'accepted' }],
        });
        for (const ur of unlockReqs) {
            const other = ur.requesterEmail === e ? ur.recipientEmail : ur.requesterEmail;
            if (!unlockedWith.includes(other)) unlockedWith.push(other);
        }

        const userDoc = await User.findOne({ email: e }).select('unlockedWith');
        if (userDoc?.unlockedWith) {
            for (const uw of userDoc.unlockedWith) {
                if (!unlockedWith.includes(uw)) unlockedWith.push(uw);
            }
        }

        res.json({ success: true, connections, unlockedWith });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error fetching connections' });
    }
});

router.get('/connections/check', async (req, res) => {
    try {
        const { emailA, emailB } = req.query;
        const Connection = (await import('../models/Connection.js')).default;
        const connection = await Connection.findOne({
            $or: [
                { requesterEmail: emailA, receiverEmail: emailB },
                { requesterEmail: emailB, receiverEmail: emailA },
            ],
        });
        const connected = connection?.status === 'accepted';
        res.json({ success: true, connected, exists: !!connection, status: connection?.status || null });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error checking connection' });
    }
});

router.post('/create-connection', async (req, res) => {
    try {
        const { requesterEmail, receiverEmail } = req.body;
        const Connection = (await import('../models/Connection.js')).default;
        if (!requesterEmail || !receiverEmail)
            return res.status(400).json({ success: false, message: 'Both emails required' });

        const receiver = await User.findOne({ email: receiverEmail });
        if (receiver && (receiver.isPremiumUser || (receiver.rating || 0) > 3)) {
            return res.status(403).json({ success: false, message: 'Premium user — upgrade required' });
        }

        const existing = await Connection.findOne({
            $or: [{ requesterEmail, receiverEmail }, { requesterEmail: receiverEmail, receiverEmail: requesterEmail }],
        });
        if (existing) return res.json({ success: true, message: 'Connection already exists', connection: existing });

        const requester  = await User.findOne({ email: requesterEmail });
        if (!requester) return res.status(404).json({ success: false, message: 'Requester not found' });

        const connection = await Connection.create({ requesterEmail, receiverEmail, status: 'pending' });

        if (req.io) {
            req.io.to(receiverEmail).emit('exchange_request_notification', {
                fromName:   requester.name || requester.email,
                fromAvatar: requester.avatar || null,
                fromEmail:  requesterEmail,
                message:    `${requester.name || requester.email} sent you a skill exchange request! ⚡`,
                timestamp:  new Date(),
            });
        }
        res.json({ success: true, message: 'Exchange request sent', connection });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error creating connection', error: err.message });
    }
});

// ── Forgot password ───────────────────────────────────────────────────────────
router.post('/forgot-password/send-otp',       async (req, res) => { try { await forgotPassword.sendOTP(req, res); }       catch { res.status(500).json({ success: false }); } });
router.post('/forgot-password/verify-otp',     async (req, res) => { try { await forgotPassword.verifyOTP(req, res); }     catch { res.status(500).json({ success: false }); } });
router.post('/forgot-password/reset-password', async (req, res) => { try { await forgotPassword.resetPassword(req, res); } catch { res.status(500).json({ success: false }); } });

// ── Unlock request system ─────────────────────────────────────────────────────
// NOTE: server.js also had these routes. authRoutes is mounted at /api/auth in server.js
// but the direct /api/unlock/* routes are in server.js. These are the /api/auth/unlock/*
// variants — both can coexist since they're on different paths.

router.post('/unlock/request', async (req, res) => {
    try {
        const { requesterEmail, requesterName, requesterAvatar, recipientEmail, recipientName, message } = req.body;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: 'Missing email fields' });

        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();

        const existingRequest = await UnlockRequest.findOne({
            requesterEmail: re, recipientEmail: ri, status: { $in: ['pending', 'accepted'] },
        });
        if (existingRequest) {
            return res.status(400).json({
                success: false,
                message: existingRequest.status === 'pending' ? 'Request already pending' : 'Already unlocked',
            });
        }

        const unlockRequest = await UnlockRequest.create({
            requesterEmail: re, requesterName: requesterName || re, requesterAvatar: requesterAvatar || null,
            recipientEmail: ri, recipientName: recipientName || ri, message: message || null,
        });

        if (req.io) {
            req.io.to(ri).emit('unlock_request_notification', {
                requestId:       unlockRequest._id,
                requesterEmail:  re,
                requesterName:   requesterName || re,
                requesterAvatar: requesterAvatar || null,
                recipientEmail:  ri,
                message:         `${requesterName || re} wants to unlock chat with you!`,
                timestamp:       new Date(),
                type:            'unlock_request',
            });
        }
        res.json({ success: true, message: 'Unlock request sent', unlockRequest });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error sending request' });
    }
});

router.get('/unlock/pending', async (req, res) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ success: false, message: 'Email required' });
        const requests = await UnlockRequest.find({ recipientEmail: email.toLowerCase(), status: 'pending' });
        res.json({ success: true, requests });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error fetching pending requests' });
    }
});

// ✅ FIX 7: accept now updates BOTH sides of unlockedWith
router.post('/unlock/accept', async (req, res) => {
    try {
        const { requestId, recipientEmail } = req.body;
        if (!requestId || !recipientEmail)
            return res.status(400).json({ success: false, message: 'Missing required fields' });

        const unlockRequest = await UnlockRequest.findByIdAndUpdate(
            requestId, { status: 'accepted', respondedAt: new Date() }, { new: true }
        );
        if (!unlockRequest) return res.status(404).json({ success: false, message: 'Request not found' });

        const re = unlockRequest.requesterEmail;
        const ri = recipientEmail.toLowerCase();

        // ✅ FIX 7: update BOTH sides so both users see the chat as unlocked
        await User.findOneAndUpdate({ email: re }, { $addToSet: { unlockedWith: ri } });
        await User.findOneAndUpdate({ email: ri }, { $addToSet: { unlockedWith: re } });

        if (req.io) {
            req.io.to(re).emit('chat_unlocked', {
                unlockedBy: ri,
                message:    `${unlockRequest.recipientName || ri} unlocked chat! You can now message freely.`,
            });
            // Also notify the accepter's own chat window
            req.io.to(ri).emit('chat_unlocked', {
                unlockedBy: ri,
                message:    'Chat unlocked!',
            });
        }
        res.json({ success: true, message: 'Unlock request accepted', unlockRequest });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error accepting request' });
    }
});

router.post('/unlock/reject', async (req, res) => {
    try {
        const { requestId } = req.body;
        if (!requestId) return res.status(400).json({ success: false, message: 'Missing requestId' });

        const unlockRequest = await UnlockRequest.findByIdAndUpdate(
            requestId, { status: 'rejected', respondedAt: new Date() }, { new: true }
        );
        if (!unlockRequest) return res.status(404).json({ success: false, message: 'Request not found' });

        if (req.io) {
            req.io.to(unlockRequest.requesterEmail).emit('unlock_request_rejected', {
                toEmail:     unlockRequest.requesterEmail,
                denierEmail: unlockRequest.recipientEmail,
                message:     `${unlockRequest.recipientName || unlockRequest.recipientEmail} declined your unlock request. Upgrade to continue chatting.`,
            });
        }
        res.json({ success: true, message: 'Unlock request rejected', unlockRequest });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error rejecting request' });
    }
});

router.get('/unlock/check', async (req, res) => {
    try {
        const { email1, email2 } = req.query;
        if (!email1 || !email2) return res.status(400).json({ success: false, message: 'Both emails required' });

        const e1 = email1.toLowerCase();
        const e2 = email2.toLowerCase();

        const [unlockReq, user1, user2] = await Promise.all([
            UnlockRequest.findOne({
                $or: [
                    { requesterEmail: e1, recipientEmail: e2, status: 'accepted' },
                    { requesterEmail: e2, recipientEmail: e1, status: 'accepted' },
                ],
            }),
            User.findOne({ email: e1 }).select('unlockedWith isPremiumUser rating'),
            User.findOne({ email: e2 }).select('unlockedWith isPremiumUser rating'),
        ]);

        const isUnlocked =
            !!unlockReq ||
            user1?.unlockedWith?.includes(e2) ||
            user2?.unlockedWith?.includes(e1) ||
            user1?.isPremiumUser === true ||
            (user1?.rating || 0) > 3;

        const hasPendingRequest = !!(await UnlockRequest.findOne({
            requesterEmail: e1, recipientEmail: e2, status: 'pending',
        }));

        res.json({ success: true, isUnlocked, hasPendingRequest });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error checking unlock status' });
    }
});

router.post('/unlock/pay', async (req, res) => {
    try {
        const { requesterEmail, recipientEmail } = req.body;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: 'Both emails required' });

        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();

        await User.updateOne({ email: re }, { $addToSet: { unlockedWith: ri } });
        await User.updateOne({ email: ri }, { $addToSet: { unlockedWith: re } });

        if (req.io) {
            req.io.to(re).emit('chat_unlocked', { unlockedBy: re, message: 'Chat unlocked via payment!' });
        }

        const user = await User.findOne({ email: re }).select('-password -backupPassword');
        res.json({ success: true, message: 'Profile unlocked', user });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error processing payment' });
    }
});

// ── Free learning ─────────────────────────────────────────────────────────────
router.post('/free-learning/request', async (req, res) => {
    try {
        const { requesterEmail, requesterName, recipientEmail, recipientName } = req.body;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: 'Emails required' });

        const Connection = (await import('../models/Connection.js')).default;
        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();

        await Connection.findOneAndUpdate(
            { $or: [{ requesterEmail: re, receiverEmail: ri }, { requesterEmail: ri, receiverEmail: re }] },
            { requesterEmail: re, receiverEmail: ri, freeLearningStatus: 'pending', freeRequestStatus: 'pending' },
            { upsert: true, new: true }
        );

        if (req.io) {
            req.io.to(ri).emit('free_learning_request_notification', {
                fromName: requesterName, fromEmail: re,
                message:  `${requesterName} requested free access to chat with you!`,
                timestamp: new Date(), type: 'free_learning_request',
            });
        }
        res.json({ success: true, message: 'Free learning request sent' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error', error: err.message });
    }
});

router.post('/free-learning/accept', async (req, res) => {
    try {
        const { requesterEmail, granterEmail, granterName } = req.body;
        if (!requesterEmail || !granterEmail)
            return res.status(400).json({ success: false, message: 'Emails required' });

        const Connection = (await import('../models/Connection.js')).default;
        const re = requesterEmail.toLowerCase();
        const ri = granterEmail.toLowerCase();

        await Connection.findOneAndUpdate(
            { $or: [{ requesterEmail: re, receiverEmail: ri }, { requesterEmail: ri, receiverEmail: re }] },
            { freeLearningStatus: 'accepted', freeRequestStatus: 'accepted' },
            { new: true }
        );

        // Also update unlockedWith so the chat check works
        await User.updateOne({ email: re }, { $addToSet: { unlockedWith: ri } });
        await User.updateOne({ email: ri }, { $addToSet: { unlockedWith: re } });

        if (req.io) {
            req.io.to(re).emit('free_learning_accepted_notification', {
                accepterName: granterName, accepterEmail: ri,
                message: `${granterName} approved your free learning request!`,
                timestamp: new Date(),
            });
            req.io.to(re).emit('chat_unlocked', { unlockedBy: ri, message: 'Free learning access granted!' });
        }
        res.json({ success: true, message: 'Free learning request accepted' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error', error: err.message });
    }
});

router.post('/free-learning/reject', async (req, res) => {
    try {
        const { requesterEmail, denierEmail, denierName } = req.body;
        if (!requesterEmail || !denierEmail)
            return res.status(400).json({ success: false, message: 'Emails required' });

        const Connection = (await import('../models/Connection.js')).default;
        const re = requesterEmail.toLowerCase();
        const ri = denierEmail.toLowerCase();

        await Connection.findOneAndUpdate(
            { $or: [{ requesterEmail: re, receiverEmail: ri }, { requesterEmail: ri, receiverEmail: re }] },
            { freeLearningStatus: 'rejected', freeRequestStatus: 'rejected' },
            { new: true }
        );

        if (req.io) {
            req.io.to(re).emit('free_learning_rejected_notification', {
                message: `${denierName} declined your free learning request.`, timestamp: new Date(),
            });
        }
        res.json({ success: true, message: 'Free learning request rejected' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error', error: err.message });
    }
});

// ── Endorsements ──────────────────────────────────────────────────────────────
router.get('/endorsements/:userId', async (req, res) => {
    try {
        const user = await User.findById(req.params.userId);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });
        res.json({ success: true, endorsements: user.endorsements || [] });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error fetching endorsements' });
    }
});

// ── Leaderboard ───────────────────────────────────────────────────────────────
// ✅ FIX: also sorts by isPremiumUser so premium users always surface
router.get('/leaderboard', async (req, res) => {
    try {
        const by     = req.query.by || 'rating';
        const sortBy = by === 'exchanges'
            ? { 'stats.completedExchanges': -1 }
            : { isPremiumUser: -1, rating: -1 };
        const users = await User.find({ isActive: true, isBlocked: false })
            .sort(sortBy).limit(50)
            .select('name email avatar rating isPremiumUser stats trustScore');
        res.json({ success: true, users });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error fetching leaderboard' });
    }
});

// ── Messages ──────────────────────────────────────────────────────────────────

// ✅ FIX 6: count BEFORE save was the off-by-one bug — we now count AFTER save
// so message 3 goes through and the lock triggers on message 4's attempt
router.post('/send-message', async (req, res) => {
    try {
        const Message = (await import('../models/Message.js')).default;
        const { senderEmail, senderName, senderAvatar, receiverEmail, receiverName, message, chatId } = req.body;

        if (!message || !senderEmail || !receiverEmail || !chatId)
            return res.status(400).json({ success: false, message: 'Missing required fields' });

        const se = senderEmail.toLowerCase();
        const re = receiverEmail.toLowerCase();

        const sender   = await User.findOne({ email: se }).select('unlockedWith isPremiumUser rating');
        const receiver = await User.findOne({ email: re }).select('unlockedWith isPremiumUser rating');

        const senderIsPremium = sender?.isPremiumUser === true || (sender?.rating || 0) > 3;
        const isUnlocked =
            senderIsPremium ||
            sender?.unlockedWith?.includes(re)   ||
            receiver?.unlockedWith?.includes(se) ||
            !!(await UnlockRequest.findOne({
                $or: [
                    { requesterEmail: se, recipientEmail: re, status: 'accepted' },
                    { requesterEmail: re, recipientEmail: se, status: 'accepted' },
                ],
            }));

        if (!isUnlocked) {
            // ✅ FIX 6: count existing messages FIRST, then decide whether to block
            const existingCount = await Message.countDocuments({ chatId, senderId: se, deletedAt: null });
            if (existingCount >= FREE_LIMIT) {
                return res.status(429).json({
                    success: false,
                    message: 'Free message limit reached',
                    limit: FREE_LIMIT,
                    senderMessageCount: existingCount,
                    requiresUnlock: true,
                });
            }
        }

        const newMessage = await Message.create({
            chatId, senderId: se, senderName, senderAvatar,
            receiverId: re, receiverName, text: message,
            timestamp: new Date(), read: false,
        });

        // Count AFTER save for the response counter
        const senderMessageCount = await Message.countDocuments({ chatId, senderId: se, deletedAt: null });

        if (req.io) {
            req.io.to(re).emit('receive_message', {
                _id: newMessage._id, chatId: newMessage.chatId,
                senderId: newMessage.senderId, senderName: newMessage.senderName,
                senderAvatar: newMessage.senderAvatar, receiverId: newMessage.receiverId,
                receiverName: newMessage.receiverName, text: newMessage.text,
                timestamp: newMessage.timestamp, read: newMessage.read,
            });
        }

        res.json({ success: true, message: newMessage, senderMessageCount });
    } catch (err) {
        console.error('Send message error:', err);
        res.status(500).json({ success: false, message: 'Error sending message' });
    }
});

router.get('/messages', async (req, res) => {
    try {
        const Message = (await import('../models/Message.js')).default;
        const { chatId, email } = req.query;
        if (!chatId || !email) return res.status(400).json({ success: false, message: 'Missing chatId or email' });

        const messages           = await Message.find({ chatId, deletedAt: null }).sort({ timestamp: 1 });
        const senderMessageCount = await Message.countDocuments({ chatId, senderId: email, deletedAt: null });
        const unreadCount        = await Message.countDocuments({ chatId, receiverId: email, read: false, deletedAt: null });

        res.json({ success: true, messages, messageCount: messages.length, senderMessageCount, unreadCount });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error fetching messages' });
    }
});

router.get('/check-message-limit', async (req, res) => {
    try {
        const Message = (await import('../models/Message.js')).default;
        const { email1, email2 } = req.query;
        if (!email1 || !email2) return res.status(400).json({ success: false, message: 'Both emails required' });
        const chatId = [email1, email2].sort().join('_');
        const count  = await Message.countDocuments({ chatId, senderId: email1, deletedAt: null });
        res.json({ success: true, messageCount: count, limit: FREE_LIMIT, remaining: Math.max(0, FREE_LIMIT - count), isLimited: count >= FREE_LIMIT });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error checking limit' });
    }
});

export default router;