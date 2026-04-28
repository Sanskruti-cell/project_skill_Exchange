import 'dotenv/config';
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { createServer } from "http";
import { Server } from "socket.io";
import Message from "./models/Message.js";
import Connection from "./models/Connection.js";
import User from "./models/User.js";
import UnlockRequest from "./models/UnlockRequest.js";
import authRoutes from "./routes/authRoutes.js";
import leaderboardRoutes from "./routes/leaderboardRoutes.js";
import { processPayment, verifyPaymentStatus, getChatUnlockStatus } from "./controllers/paymentController.js";

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
    cors: {
        origin: [
            process.env.FRONTEND_URL || "http://localhost:5173",
            "http://localhost:3000",
            "http://localhost:5174",
            "http://localhost:5175",
            process.env.PRODUCTION_URL || ""
        ].filter(Boolean),
        methods: ["GET", "POST", "PUT", "DELETE"],
        credentials: true,
        allowedHeaders: ["Content-Type", "Authorization"],
        maxAge: 86400
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 10,
});

mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => console.log("✅ MongoDB connected successfully"))
    .catch(err => {
        console.error("❌ MongoDB connection failed:", err.message);
        process.exit(1);
    });

app.use(cors({
    origin: [
        process.env.FRONTEND_URL || "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:5174",
        "http://localhost:5175",
        process.env.PRODUCTION_URL || ""
    ].filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 200
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', req.headers.origin);
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    req.io = io;
    next();
});

app.use("/api/auth",        authRoutes);
app.use("/api/leaderboard", leaderboardRoutes);

// ✅ Permanent Fix: Mount all auth/unlock/upgrade routes under /api
// This ensures /api/upgrade, /api/unlock/check, etc. all work perfectly.
app.use("/api", authRoutes);

const onlineUsers          = new Map();
const pendingNotifications = new Map();

function queueNotification(toEmail, event, payload) {
    if (!pendingNotifications.has(toEmail)) pendingNotifications.set(toEmail, []);
    const existing    = pendingNotifications.get(toEmail);
    const isDuplicate = existing.some(
        n => n.event === event && n.payload.fromEmail === payload.fromEmail
    );
    if (!isDuplicate) {
        existing.push({ event, payload });
        console.log(`📬 Queued "${event}" for offline user: ${toEmail}`);
    }
}

function flushPendingNotifications(email, socket) {
    const pending = pendingNotifications.get(email);
    if (!pending || pending.length === 0) return;
    console.log(`📤 Flushing ${pending.length} pending notification(s) for ${email}`);
    pending.forEach(({ event, payload }) => socket.emit(event, payload));
    pendingNotifications.delete(email);
}

function emitWithRetry(toEmail, event, payload, retries = 3, delayMs = 800) {
    const room     = io.sockets.adapter.rooms.get(toEmail);
    const roomSize = room ? room.size : 0;
    if (roomSize > 0) {
        io.to(toEmail).emit(event, payload);
        console.log(`✅ Emitted "${event}" to "${toEmail}" (${roomSize} socket(s))`);
        return;
    }
    if (retries <= 0) {
        console.warn(`⚠️ Room "${toEmail}" still empty — queuing`);
        queueNotification(toEmail, event, payload);
        return;
    }
    console.warn(`⚠️ Room "${toEmail}" empty. Retrying in ${delayMs}ms... (${retries} left)`);
    setTimeout(() => emitWithRetry(toEmail, event, payload, retries - 1, delayMs), delayMs);
}

async function canUserChat(senderEmail, receiverEmail) {
    try {
        const sender   = await User.findOne({ email: senderEmail });
        const receiver = await User.findOne({ email: receiverEmail });
        if (!sender || !receiver) return { allowed: false, reason: 'user_not_found' };

        if (sender.isPremiumUser || sender.isPremium) return { allowed: true, reason: 'sender_premium' };
        if (!receiver.isPremiumUser && !receiver.isPremium) return { allowed: true, reason: 'both_free' };

        const connection = await Connection.findOne({
            $or: [
                { requesterEmail: senderEmail, receiverEmail: receiverEmail },
                { requesterEmail: receiverEmail, receiverEmail: senderEmail }
            ]
        });
        // ✅ ROOT BUG FIX: removed connection?.status === 'accepted' bypass.
        //    Exchange accepted = can START chatting (3-message limit applies for free users).
        //    Only explicit unlock actions grant unlimited chat.
        if (connection?.freeRequestStatus === 'accepted')                           return { allowed: true, reason: 'free_request_accepted' };
        if (connection?.freeLearningStatus === 'accepted')                          return { allowed: true, reason: 'free_learning_accepted' };

        const unlockReq = await UnlockRequest.findOne({
            $or: [
                { requesterEmail: senderEmail, recipientEmail: receiverEmail, status: 'accepted' },
                { requesterEmail: receiverEmail, recipientEmail: senderEmail, status: 'accepted' }
            ]
        });
        if (unlockReq) return { allowed: true, reason: 'unlock_accepted' };

        if (sender.unlockedWith?.includes(receiverEmail)) return { allowed: true, reason: 'unlocked_with' };

        const messageCount = await Message.countDocuments({
            chatId:   [senderEmail, receiverEmail].sort().join('_'),
            senderId: senderEmail
        });
        if (messageCount >= 3) return { allowed: false, reason: 'message_limit_reached', messageCount };
        return { allowed: true, reason: 'within_free_limit', messageCount };
    } catch (err) {
        console.error('Error checking chat permission:', err);
        return { allowed: false, reason: 'error' };
    }
}

// ── Matches ───────────────────────────────────────────────────────────────────
app.get("/api/matches", async (req, res) => {
    try {
        const { email, limit = 50 } = req.query;
        if (!email) return res.status(400).json({ success: false, message: "email required" });

        const currentUser = await User.findOne({ email: email.toLowerCase() });
        if (!currentUser) return res.status(404).json({ success: false, message: "User not found" });

        const mySkillsHave = currentUser.skillsHave || [];
        const mySkillsWant = currentUser.skillsWant || [];

        const query = {
            email:    { $ne: email.toLowerCase() },
            isActive: { $ne: false },
            isBlocked: { $ne: true },
            $or: [
                ...(mySkillsWant.length > 0 ? [{ skillsHave: { $in: mySkillsWant } }] : []),
                ...(mySkillsHave.length > 0 ? [{ skillsWant: { $in: mySkillsHave } }] : []),
            ]
        };

        const hasSkills = mySkillsHave.length > 0 || mySkillsWant.length > 0;

        const dbQuery = hasSkills
            ? User.find(query)
            : User.find({ email: { $ne: email.toLowerCase() }, isActive: { $ne: false }, isBlocked: { $ne: true } });

        const users = await dbQuery
            .select('_id name email avatar bio skillsHave skillsWant rating isPremiumUser level experience availability')
            .limit(parseInt(limit) || 50);

        const enriched = users.map(u => {
            const uObj     = u.toObject({ virtuals: true });
            const overlap  = (uObj.skillsHave || []).filter(s => mySkillsWant.includes(s));
            const youTeach = mySkillsHave.filter(s => (uObj.skillsWant || []).includes(s));
            const matchScore = Math.min(100, Math.round(
                ((overlap.length + youTeach.length) / Math.max(1, mySkillsWant.length)) * 100
            ));
            return {
                ...uObj,
                isPremium: (uObj.rating || 0) > 3 || uObj.isPremiumUser === true,
                matchScore,
            };
        });

        enriched.sort((a, b) => b.matchScore - a.matchScore);

        console.log(`✅ Returned ${enriched.length} skill-matched matches for ${email}`);
        res.json({ success: true, matches: enriched, count: enriched.length });
    } catch (err) {
        console.error("Get matches error:", err);
        res.status(500).json({ success: false, message: "Error fetching matches", error: err.message });
    }
});

// ── Live Classes ───────────────────────────────────────────────────────────────
app.get("/api/live-classes", async (req, res) => {
    try {
        const LiveClass = (await import("./models/LiveClass.js")).default;
        if (!LiveClass) return res.json({ success: true, classes: [] });
        const classes = await LiveClass.find().sort({ date: 1 });
        res.json({ success: true, classes });
    } catch (err) {
        console.error("Get live classes error:", err);
        res.json({ success: true, classes: [] });
    }
});

app.post("/api/live-classes", async (req, res) => {
    try {
        const { title, description, skill, date, time, duration, maxCapacity, meetLink, hostEmail, hostName, hostAvatar } = req.body;
        const LiveClass = (await import("./models/LiveClass.js")).default;
        if (!LiveClass) return res.status(500).json({ success: false, message: "LiveClass model not found" });
        const newClass = await LiveClass.create({
            title, description, skill, date, time, duration, maxCapacity, meetLink,
            hostEmail, hostName, hostAvatar,
            enrolledUsers: [hostEmail],
            enrolledCount: 1,
            roomId: `room-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
        });
        res.json({ success: true, message: "Class created", class: newClass });
    } catch (err) {
        console.error("Create live class error:", err);
        res.status(500).json({ success: false, message: "Error creating class" });
    }
});

app.post("/api/live-classes/join", async (req, res) => {
    try {
        const { classId, userEmail } = req.body;
        const LiveClass = (await import("./models/LiveClass.js")).default;
        if (!LiveClass) return res.status(500).json({ success: false, message: "LiveClass model not found" });
        const liveClass = await LiveClass.findByIdAndUpdate(
            classId,
            { $addToSet: { enrolledUsers: userEmail }, $inc: { enrolledCount: 1 } },
            { new: true }
        );
        if (!liveClass) return res.status(404).json({ success: false, message: "Class not found" });
        res.json({ success: true, message: "Joined successfully", class: liveClass });
    } catch (err) {
        res.status(500).json({ success: false, message: "Error joining class" });
    }
});

// ── User ──────────────────────────────────────────────────────────────────────
app.get("/api/user", async (req, res) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ success: false, message: "email required" });
        const user = await User.findOne({ email: email.toLowerCase() }).select('-password');
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        const userObj = user.toObject({ virtuals: true });
        res.json({ success: true, user: userObj });
    } catch (err) {
        res.status(500).json({ success: false, message: "Error fetching user" });
    }
});

app.get("/api/user-by-id", async (req, res) => {
    try {
        const { id } = req.query;
        if (!id) return res.status(400).json({ success: false, message: "id required" });
        const user = await User.findById(id).select('-password');
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        const userObj = user.toObject({ virtuals: true });
        res.json({ success: true, user: userObj });
    } catch (err) {
        res.status(500).json({ success: false, message: "Error fetching user" });
    }
});

// ── Connections ────────────────────────────────────────────────────────────────
app.get("/api/connections", async (req, res) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ success: false, message: "email required" });
        const e = email.toLowerCase();

        // All accepted connections — used for the sidebar contact list
        const connections = await Connection.find({
            $or: [{ requesterEmail: e }, { receiverEmail: e }],
            status: "accepted"
        });

        // ✅ FIXED: unlockedWith = only genuinely unlocked users
        const unlockedWith = [];

        for (const conn of connections) {
            const other = conn.requesterEmail === e ? conn.receiverEmail : conn.requesterEmail;
            // Only free-learning explicitly accepted — NOT just connection accepted
            if (
                (conn.freeRequestStatus === 'accepted' || conn.freeLearningStatus === 'accepted') &&
                !unlockedWith.includes(other)
            ) {
                unlockedWith.push(other);
            }
        }

        // Paid unlock requests
        const unlockReqs = await UnlockRequest.find({
            $or: [
                { requesterEmail: e, status: "accepted" },
                { recipientEmail: e, status: "accepted" }
            ]
        });
        for (const ur of unlockReqs) {
            const other = ur.requesterEmail === e ? ur.recipientEmail : ur.requesterEmail;
            if (!unlockedWith.includes(other)) unlockedWith.push(other);
        }

        // User.unlockedWith (set by payment or free-learning accept)
        const userDoc = await User.findOne({ email: e }).select('unlockedWith');
        if (userDoc?.unlockedWith) {
            for (const uw of userDoc.unlockedWith) {
                if (!unlockedWith.includes(uw)) unlockedWith.push(uw);
            }
        }

        res.json({ success: true, connections, unlockedWith });
    } catch (err) {
        console.error("Connections error:", err);
        res.status(500).json({ success: false, message: "Error fetching connections" });
    }
});


app.get("/api/connections/check", async (req, res) => {
    try {
        const { emailA, emailB } = req.query;
        if (!emailA || !emailB)
            return res.status(400).json({ success: false, message: "Both emails required" });
        const a = emailA.toLowerCase();
        const b = emailB.toLowerCase();
        const connection = await Connection.findOne({
            $or: [
                { requesterEmail: a, receiverEmail: b },
                { requesterEmail: b, receiverEmail: a }
            ],
            status: "accepted"
        });
        res.json({ success: true, connected: !!connection, connection });
    } catch (err) {
        res.status(500).json({ success: false, message: "Error checking connection" });
    }
});

// ── Messages ───────────────────────────────────────────────────────────────────
app.get("/api/messages", async (req, res) => {
    const { senderId, receiverId, chatId, email } = req.query;
    try {
        let messages;
        if (chatId) {
            messages = await Message.find({ chatId }).sort({ timestamp: 1 });
        } else if (senderId && receiverId) {
            messages = await Message.find({
                $or: [
                    { senderId, receiverId },
                    { senderId: receiverId, receiverId: senderId }
                ]
            }).sort({ timestamp: 1 });
        } else {
            return res.status(400).json({ success: false, message: "chatId or email pair required" });
        }
        let senderMessageCount = 0;
        if (email && messages.length > 0) {
            senderMessageCount = messages.filter(m => m.senderId === email).length;
        }
        res.json({ success: true, messages, count: messages.length, senderMessageCount });
    } catch (err) {
        console.error("Get messages error:", err);
        res.status(500).json({ success: false, message: "Error fetching messages", error: err.message });
    }
});

app.post("/api/send-message", async (req, res) => {
    try {
        const { senderEmail, senderName, senderAvatar, receiverEmail, receiverName, message, chatId } = req.body;
        if (!senderEmail || !receiverEmail || !message || !chatId)
            return res.status(400).json({ success: false, message: "Missing required fields" });
        const permission = await canUserChat(senderEmail, receiverEmail);
        if (!permission.allowed) {
            return res.json({ success: false, requiresUnlock: true, reason: permission.reason });
        }
        const saved = await Message.create({
            chatId,
            senderId:     senderEmail,
            senderName:   senderName || "Anonymous",
            senderAvatar: senderAvatar || null,
            receiverId:   receiverEmail,
            receiverName: receiverName || "Anonymous",
            text:         message,
            timestamp:    new Date(),
            read:         false
        });
        const senderMessageCount = await Message.countDocuments({ chatId, senderId: senderEmail });
        emitWithRetry(receiverEmail, "receive_message", saved);
        res.json({ success: true, message: saved, senderMessageCount });
    } catch (err) {
        console.error("Send message error:", err);
        res.status(500).json({ success: false, message: "Error sending message" });
    }
});

// ── Unlock ─────────────────────────────────────────────────────────────────────
// ✅ FIX Bug 2: /api/unlock/request was MISSING — Chat.jsx LockBanner calls this endpoint
//    but server.js had no route for it (only authRoutes had /api/auth/unlock/request).
app.post("/api/unlock/request", async (req, res) => {
    try {
        const { requesterEmail, requesterName, requesterAvatar, recipientEmail, recipientName, message } = req.body;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: "Missing email fields" });
        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();
        const existingRequest = await UnlockRequest.findOne({
            requesterEmail: re, recipientEmail: ri, status: { $in: ['pending', 'accepted'] }
        });
        if (existingRequest) {
            return res.json({
                success: false,
                message: existingRequest.status === 'pending' ? 'Request already pending' : 'Already unlocked'
            });
        }
        const unlockRequest = await UnlockRequest.create({
            requesterEmail: re,
            requesterName:   requesterName || re,
            requesterAvatar: requesterAvatar || null,
            recipientEmail:  ri,
            recipientName:   recipientName || ri,
            message:         message || null
        });
        emitWithRetry(ri, "unlock_request_notification", {
            requestId:       unlockRequest._id,
            requesterEmail:  re,
            requesterName:   requesterName || re,
            requesterAvatar: requesterAvatar || null,
            recipientEmail:  ri,
            message:         `${requesterName || re} wants to unlock chat with you!`,
            timestamp:       new Date(),
            type:            'unlock_request',
        });
        res.json({ success: true, message: "Unlock request sent", unlockRequest });
    } catch (err) {
        console.error("Unlock request error:", err);
        res.status(500).json({ success: false, message: "Error sending request" });
    }
});

app.get("/api/unlock/check", async (req, res) => {
    try {
        const { email1, email2 } = req.query;
        if (!email1 || !email2)
            return res.status(400).json({ success: false, message: "Both emails required" });
        const e1 = email1.toLowerCase();
        const e2 = email2.toLowerCase();

        const unlockReq = await UnlockRequest.findOne({
            $or: [
                { requesterEmail: e1, recipientEmail: e2 },
                { requesterEmail: e2, recipientEmail: e1 }
            ]
        });

        const connection = await Connection.findOne({
            $or: [
                { requesterEmail: e1, receiverEmail: e2 },
                { requesterEmail: e2, receiverEmail: e1 }
            ]
        });

        const user1 = await User.findOne({ email: e1 }).select('unlockedWith isPremiumUser');
        const directUnlock = user1?.unlockedWith?.includes(e2);

        // ✅ ROOT BUG FIX: connection.status === "accepted" was REMOVED.
        //    An accepted exchange/chat request just means users can START chatting (up to 3 messages).
        //    "Unlocked" = only when free learning is granted, payment done, or explicit unlock accepted.
        const isUnlocked =
            connection?.freeRequestStatus === "accepted"   ||
            connection?.freeLearningStatus === "accepted"  ||
            unlockReq?.status === "accepted"               ||
            directUnlock                                   ||
            user1?.isPremiumUser === true;

        res.json({
            success:           true,
            isUnlocked,
            hasPendingRequest: unlockReq?.status === "pending",
            status:            unlockReq?.status || "none"
        });
    } catch (err) {
        console.error("Unlock check error:", err);
        res.status(500).json({ success: false, message: "Error checking unlock status" });
    }
});
app.post("/api/unlock/accept", async (req, res) => {
    try {
        const { requestId, recipientEmail } = req.body;
        if (!requestId)
            return res.status(400).json({ success: false, message: "requestId required" });
        const unlockReq = await UnlockRequest.findByIdAndUpdate(
            requestId,
            { status: "accepted", respondedAt: new Date() },
            { new: true }
        );
        if (!unlockReq)
            return res.status(404).json({ success: false, message: "Request not found" });
        await User.updateOne(
            { email: unlockReq.requesterEmail },
            { $addToSet: { unlockedWith: unlockReq.recipientEmail } }
        );
        await User.updateOne(
            { email: unlockReq.recipientEmail },
            { $addToSet: { unlockedWith: unlockReq.requesterEmail } }
        );
        emitWithRetry(unlockReq.requesterEmail, "chat_unlocked", {
            unlockedBy: unlockReq.recipientEmail,
            message:    "Your chat unlock request was accepted! 🎉"
        });
        res.json({ success: true, message: "Chat unlocked" });
    } catch (err) {
        console.error("Unlock accept error:", err);
        res.status(500).json({ success: false, message: "Error accepting unlock" });
    }
});

app.post("/api/unlock/reject", async (req, res) => {
    try {
        const { requestId } = req.body;
        if (!requestId)
            return res.status(400).json({ success: false, message: "requestId required" });
        const unlockReq = await UnlockRequest.findByIdAndUpdate(
            requestId,
            { status: "rejected", respondedAt: new Date() },
            { new: true }
        );
        if (!unlockReq)
            return res.status(404).json({ success: false, message: "Request not found" });
        emitWithRetry(unlockReq.requesterEmail, "unlock_request_rejected", {
            toEmail: unlockReq.requesterEmail,
            message: "Your unlock request was declined."
        });
        res.json({ success: true, message: "Request rejected" });
    } catch (err) {
        console.error("Unlock reject error:", err);
        res.status(500).json({ success: false, message: "Error rejecting unlock" });
    }
});

// ✅ FIX Bug 8: Removed duplicate GET /api/unlock/check that had the broken rating-based unlock logic.
//    The correct version (without rating check) is defined above at line ~424.

app.get("/api/unlock/pending", async (req, res) => {
    try {
        const { email } = req.query;
        if (!email)
            return res.status(400).json({ success: false, message: "email required" });
        const requests = await UnlockRequest.find({
            recipientEmail: email.toLowerCase(),
            status:         "pending"
        });
        res.json({ success: true, requests });
    } catch (err) {
        console.error("Unlock pending error:", err);
        res.status(500).json({ success: false, message: "Error fetching pending requests" });
    }
});

app.post("/api/unlock/pay", async (req, res) => {
    try {
        const { requesterEmail, recipientEmail } = req.body;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: "Missing emails" });
        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();
        await User.updateOne({ email: re }, { $addToSet: { unlockedWith: ri } });
        await User.updateOne({ email: ri }, { $addToSet: { unlockedWith: re } });
        emitWithRetry(re, "chat_unlocked", { unlockedBy: re, message: "Chat unlocked via payment 🎉" });
        res.json({ success: true, message: "Chat unlocked" });
    } catch (err) {
        console.error("Unlock pay error:", err);
        res.status(500).json({ success: false, message: "Error processing payment unlock" });
    }
});

// ── Payment Processing ─────────────────────────────────────────────────────────
// ✅ NEW: Process dummy ₹99 payment for chat unlock
app.post("/api/payment/process", (req, res) => {
    // Inject io into the request for socket.io emissions
    req.io = io;
    processPayment(req, res);
});

// ✅ NEW: Verify payment status
app.get("/api/payment/verify", verifyPaymentStatus);

// ✅ NEW: Get chat unlock status
app.get("/api/chat/unlock-status", getChatUnlockStatus);

// ── Premium Upgrade ────────────────────────────────────────────────────────────
app.post("/api/premium/upgrade", async (req, res) => {
    try {
        const { userEmail, targetProfileId } = req.body;
        if (!userEmail)
            return res.status(400).json({ success: false, message: "userEmail required" });
        const ue = userEmail.toLowerCase();
        const updatedUser = await User.findOneAndUpdate(
            { email: ue },
            { $set: { isPremiumUser: true } },
            { new: true, select: '-password' }
        );
        if (!updatedUser)
            return res.status(404).json({ success: false, message: "User not found" });
        if (targetProfileId) {
            let targetUser = null;
            if (mongoose.Types.ObjectId.isValid(targetProfileId)) {
                targetUser = await User.findById(targetProfileId).select('email');
            }
            if (!targetUser) {
                targetUser = await User.findOne({ email: targetProfileId.toLowerCase() }).select('email');
            }
            if (targetUser) {
                const targetEmail = targetUser.email;
                await User.updateOne({ email: ue },          { $addToSet: { unlockedWith: targetEmail } });
                await User.updateOne({ email: targetEmail }, { $addToSet: { unlockedWith: ue } });
                await UnlockRequest.findOneAndUpdate(
                    { requesterEmail: ue, recipientEmail: targetEmail },
                    { requesterEmail: ue, recipientEmail: targetEmail, status: 'accepted', respondedAt: new Date() },
                    { upsert: true, new: true }
                );
                emitWithRetry(ue,          "chat_unlocked", { unlockedBy: ue, message: "Chat unlocked via premium upgrade 🎉" });
                emitWithRetry(targetEmail, "chat_unlocked", { unlockedBy: ue, message: "Someone unlocked your chat 🎉" });
            }
        }
        const userObj = updatedUser.toObject({ virtuals: true });
        res.json({ success: true, message: "Premium activated", user: { ...userObj, isPremium: true, isPremiumUser: true } });
    } catch (err) {
        console.error("Premium upgrade error:", err);
        res.status(500).json({ success: false, message: "Error activating premium" });
    }
});

// ── Free Learning ──────────────────────────────────────────────────────────────
app.post("/api/free-learning/request", async (req, res) => {
    try {
        const { requesterEmail, requesterName, requesterAvatar, recipientEmail, recipientName } = req.body;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: "Missing email fields" });
        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();
        const existing = await Connection.findOne({
            $or: [
                { requesterEmail: re, receiverEmail: ri },
                { requesterEmail: ri, receiverEmail: re }
            ]
        });
        if (existing?.freeRequestStatus === 'accepted' || existing?.freeLearningStatus === 'accepted')
            return res.json({ success: true, message: "Already unlocked", alreadyUnlocked: true });
        if (existing?.freeRequestStatus === 'pending' || existing?.freeLearningStatus === 'pending')
            return res.json({ success: true, message: "Request already pending", alreadyPending: true });

        // ✅ FIX: set BOTH field names so all check paths work
        await Connection.findOneAndUpdate(
            { requesterEmail: re, receiverEmail: ri },
            {
                requesterEmail:      re,
                receiverEmail:       ri,
                freeRequestStatus:   'pending',
                freeLearningStatus:  'pending',
                freeRequesterName:   requesterName,
                freeRequesterAvatar: requesterAvatar || null,
            },
            { upsert: true, new: true }
        );
        const payload = {
            fromEmail:      re,
            fromName:       requesterName,
            fromAvatar:     requesterAvatar || null,
            recipientEmail: ri,
            message:        `${requesterName} is requesting free chat access!`,
            timestamp:      new Date(),
            type:           'free_learning_request',
        };
        emitWithRetry(ri, "free_learning_request_notification", payload);
        res.json({ success: true, message: "Free learning request sent" });
    } catch (err) {
        console.error("Free learning request error:", err);
        res.status(500).json({ success: false, message: "Error sending request" });
    }
});

app.post("/api/free-learning/accept", async (req, res) => {
    try {
        const { requesterEmail, recipientEmail } = req.body;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: "Missing emails" });
        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();

        // ✅ FIX: set BOTH field names + search both directions
        await Connection.findOneAndUpdate(
            {
                $or: [
                    { requesterEmail: re, receiverEmail: ri },
                    { requesterEmail: ri, receiverEmail: re },
                ]
            },
            {
                freeRequestStatus:  'accepted',
                freeLearningStatus: 'accepted',
            },
            { new: true }
        );

        // Also unlock at User level so canUserChat() unlockedWith path works too
        await User.updateOne({ email: re }, { $addToSet: { unlockedWith: ri } });
        await User.updateOne({ email: ri }, { $addToSet: { unlockedWith: re } });

        const payload = {
            fromEmail:     ri,
            unlockedBy:    ri,
            accepterEmail: ri,
            message:       "Your free learning request was accepted! 🎉 You can now chat freely.",
            timestamp:     new Date(),
        };

        // ✅ FIX: correct event name that Chat.jsx listens for
        emitWithRetry(re, "free_learning_accepted_notification", payload);
        res.json({ success: true, message: "Free learning access granted" });
    } catch (err) {
        console.error("Free learning accept error:", err);
        res.status(500).json({ success: false, message: "Error accepting request" });
    }
});

app.post("/api/free-learning/reject", async (req, res) => {
    try {
        const { requesterEmail, recipientEmail } = req.body;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: "Missing emails" });
        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();
        await Connection.findOneAndUpdate(
            {
                $or: [
                    { requesterEmail: re, receiverEmail: ri },
                    { requesterEmail: ri, receiverEmail: re },
                ]
            },
            {
                freeRequestStatus:  'rejected',
                freeLearningStatus: 'rejected',
            },
            { new: true }
        );
        const payload = {
            deniedBy:  ri,
            message:   "Your free learning request was declined.",
            timestamp: new Date(),
        };
        // ✅ FIX: correct event name that Chat.jsx listens for
        emitWithRetry(re, "free_learning_rejected_notification", payload);
        res.json({ success: true, message: "Request rejected" });
    } catch (err) {
        console.error("Free learning reject error:", err);
        res.status(500).json({ success: false, message: "Error rejecting request" });
    }
});

app.get("/api/free-learning/status", async (req, res) => {
    try {
        const { requesterEmail, recipientEmail } = req.query;
        if (!requesterEmail || !recipientEmail)
            return res.status(400).json({ success: false, message: "Both emails required" });
        const re = requesterEmail.toLowerCase();
        const ri = recipientEmail.toLowerCase();
        const connection = await Connection.findOne({
            $or: [
                { requesterEmail: re, receiverEmail: ri },
                { requesterEmail: ri, receiverEmail: re }
            ]
        });
        // ✅ FIX: check both field names, whichever is set
        const status = connection?.freeLearningStatus !== 'none' && connection?.freeLearningStatus
            ? connection.freeLearningStatus
            : (connection?.freeRequestStatus || 'none');
        res.json({
            success:    true,
            status,
            isUnlocked: status === 'accepted',
            isPending:  status === 'pending',
            isRejected: status === 'rejected',
        });
    } catch (err) {
        res.status(500).json({ success: false, message: "Error checking status" });
    }
});

// ── Reviews ────────────────────────────────────────────────────────────────────
app.get("/api/reviews/:userId", async (req, res) => {
    try {
        const user = await User.findById(req.params.userId).select('reviews');
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        res.json({ success: true, reviews: user.reviews || [] });
    } catch (err) {
        res.status(500).json({ success: false, message: "Error fetching reviews" });
    }
});

app.post("/api/reviews", async (req, res) => {
    try {
        const { userId, reviewerName, reviewerEmail, reviewerAvatar, rating, comment, skill } = req.body;
        if (!userId || !comment || !rating)
            return res.status(400).json({ success: false, message: "Missing required fields" });
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        const already = user.reviews?.find(r => r.reviewerEmail === reviewerEmail);
        if (already) return res.status(400).json({ success: false, message: "You already reviewed this user" });
        const review = { reviewerName, reviewerEmail, reviewerAvatar, rating, comment, skill, createdAt: new Date() };
        user.reviews = user.reviews || [];
        user.reviews.push(review);
        const avg = user.reviews.reduce((a, r) => a + r.rating, 0) / user.reviews.length;
        user.rating = Math.round(avg * 10) / 10;
        await user.save();
        res.json({ success: true, review });
    } catch (err) {
        res.status(500).json({ success: false, message: "Error submitting review" });
    }
});

// ── Endorsements ───────────────────────────────────────────────────────────────
app.get("/api/endorsements/:userId", async (req, res) => {
    try {
        const user = await User.findById(req.params.userId).select('endorsements');
        if (!user) return res.status(404).json({ success: false });
        const endorsements = (user.endorsements || []).map(e => ({ skill: e.skill, endorserId: e.endorsedBy }));
        res.json({ success: true, endorsements });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

app.post("/api/endorsements", async (req, res) => {
    try {
        const { endorserId, endorseeId, skill } = req.body;
        const user = await User.findById(endorseeId);
        if (!user) return res.status(404).json({ success: false });
        const already = user.endorsements?.find(e => e.skill === skill && e.endorsedBy === endorserId);
        if (already) return res.status(400).json({ success: false, message: "Already endorsed" });
        user.endorsements = user.endorsements || [];
        user.endorsements.push({ skill, endorsedBy: endorserId, createdAt: new Date() });
        await user.save();
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

// ── Debug ──────────────────────────────────────────────────────────────────────
app.get("/api/debug/online", (req, res) => {
    const rooms   = {};
    const pending = {};
    for (const [email, socketSet] of onlineUsers.entries()) rooms[email] = socketSet.size;
    for (const [email, notifs]   of pendingNotifications.entries()) pending[email] = notifs.map(n => n.event);
    res.json({ onlineCount: onlineUsers.size, rooms, pendingNotifications: pending });
});

// ═══════════════════════════════════════════════════════════════════════════
// SOCKET.IO HANDLERS
// ═══════════════════════════════════════════════════════════════════════════

io.on("connection", (socket) => {
    console.log("🔌 Socket connected:", socket.id);

    socket.on("user_online", (email) => {
        if (!email) return;
        socket.join(email);
        if (!onlineUsers.has(email)) onlineUsers.set(email, new Set());
        onlineUsers.get(email).add(socket.id);
        console.log(`👤 ${email} joined room. Sockets: ${onlineUsers.get(email).size}`);
        flushPendingNotifications(email, socket);
        io.emit("online_users", Array.from(onlineUsers.keys()));
    });

    socket.on("send_message", async ({ senderId, senderName, senderAvatar, receiverId, receiverName, text, chatId }) => {
        try {
            if (!senderId || !receiverId || !text || !chatId) {
                socket.emit("message_error", { message: "Missing required fields" });
                return;
            }
            const permission = await canUserChat(senderId, receiverId);
            if (!permission.allowed) {
                // ✅ ENHANCED: Emit detailed unlock options when limit reached
                socket.emit("chat_blocked", {
                    reason:       permission.reason,
                    message:      permission.reason === 'message_limit_reached'
                        ? '🔒 Free message limit (3) reached'
                        : 'Chat blocked',
                    messageCount: permission.messageCount || 0,
                    limit:        3,
                    // ✅ NEW: Options to present to user
                    options: permission.reason === 'message_limit_reached' ? [
                        { 
                            type: 'free_learning_request',
                            label: 'Request Free Learning',
                            description: 'Ask for free access to continue chatting',
                            icon: '📚'
                        },
                        { 
                            type: 'upgrade_premium',
                            label: 'Upgrade to Premium',
                            description: 'Pay ₹99 to unlock this chat',
                            icon: '⭐'
                        }
                    ] : [],
                    requesterEmail: senderId,
                    recipientEmail: receiverId,
                    recipientName: receiverName
                });
                return;
            }
            const message = await Message.create({
                chatId, senderId,
                senderName:   senderName || "Anonymous",
                senderAvatar: senderAvatar || null,
                receiverId,
                receiverName: receiverName || "Anonymous",
                text, timestamp: new Date(), read: false
            });
            io.to(receiverId).emit("receive_message", message);
            io.to(senderId).emit("message_sent", message);
            if (permission.reason === 'within_free_limit' && (permission.messageCount || 0) === 2) {
                io.to(senderId).emit("chat_limit_warning", { message: "⚠️ This is your last free message (3/3). Next message will require unlock.", remaining: 1 });
            }
        } catch (err) {
            console.error("❌ Message error:", err);
            socket.emit("message_error", { message: "Failed to save message", error: err.message });
        }
    });

    socket.on("mark_read", async ({ chatId, myEmail }) => {
        try {
            await Message.updateMany({ chatId, receiverId: myEmail, read: false }, { $set: { read: true } });
        } catch (err) { console.error("Mark read error:", err); }
    });

    socket.on("typing", ({ from, to }) => { io.to(to).emit("user_typing", { from }); });

    socket.on("exchange_request", ({ fromName, fromAvatar, fromEmail, toEmail }, ack) => {
        console.log(`📨 Exchange request: ${fromEmail} → ${toEmail}`);
        emitWithRetry(toEmail, "exchange_request_notification", {
            fromName, fromAvatar, fromEmail,
            message: `${fromName} sent you a skill exchange request! ⚡`,
            timestamp: new Date(), type: 'exchange_request',
        });
        if (typeof ack === 'function') ack({ success: true });
    });

    socket.on("exchange_request_accepted", async ({ toEmail, accepterName, accepterAvatar, accepterEmail }) => {
        try {
            await Connection.findOneAndUpdate(
                { requesterEmail: toEmail, receiverEmail: accepterEmail },
                { requesterEmail: toEmail, receiverEmail: accepterEmail, status: 'accepted' },
                { upsert: true, new: true }
            );
        } catch (err) { console.error("Connection save error:", err); }
        emitWithRetry(toEmail, "exchange_request_accepted_notification", {
            accepterName, accepterAvatar, accepterEmail,
            message: `${accepterName} accepted your exchange request! 🎉`, timestamp: new Date(),
        });
    });

    socket.on("free_learning_request", async ({ requesterEmail, requesterName, requesterAvatar, recipientEmail }) => {
        try {
            const re = requesterEmail?.toLowerCase();
            const ri = recipientEmail?.toLowerCase();
            if (!re || !ri) return;
            // ✅ FIX Bug 6: use $or so the query works regardless of which side created the Connection
            await Connection.findOneAndUpdate(
                {
                    $or: [
                        { requesterEmail: re, receiverEmail: ri },
                        { requesterEmail: ri, receiverEmail: re },
                    ]
                },
                {
                    freeRequestStatus:  'pending',
                    freeLearningStatus: 'pending',
                    freeRequesterName:  requesterName,
                },
                { upsert: false, new: true }
            );
            emitWithRetry(ri, "free_learning_request_notification", {
                fromEmail: re, fromName: requesterName, fromAvatar: requesterAvatar || null,
                recipientEmail: ri, message: `${requesterName} is requesting free chat access!`,
                timestamp: new Date(), type: 'free_learning_request',
            });
        } catch (err) { console.error("Free learning socket error:", err); }
    });

    // ✅ NEW: Handle free learning request acceptance
    socket.on("accept_free_learning_request", async ({ requesterEmail, recipientEmail, requesterName }) => {
        try {
            const re = requesterEmail?.toLowerCase();
            const ri = recipientEmail?.toLowerCase();
            if (!re || !ri) return;

            // ✅ FIX Bug 4: use $or so update works regardless of which user created the Connection
            await Connection.findOneAndUpdate(
                {
                    $or: [
                        { requesterEmail: re, receiverEmail: ri },
                        { requesterEmail: ri, receiverEmail: re },
                    ]
                },
                {
                    freeLearningStatus: 'accepted',
                    freeRequestStatus:  'accepted'
                },
                { new: true }
            );

            // Unlock chat for both users
            await User.updateOne(
                { email: re },
                { $addToSet: { unlockedWith: ri } }
            );
            await User.updateOne(
                { email: ri },
                { $addToSet: { unlockedWith: re } }
            );

            // Create or update UnlockRequest
            await UnlockRequest.findOneAndUpdate(
                { requesterEmail: re, recipientEmail: ri },
                {
                    status: 'accepted',
                    respondedAt: new Date(),
                    approvedByRecipient: true
                },
                { upsert: true, new: true }
            );

            // Notify requester that request was accepted
            emitWithRetry(re, "free_learning_accepted_notification", {
                from: ri,
                fromName: requesterName,
                message: `✅ Your free learning request was accepted! Chat unlocked permanently.`,
                timestamp: new Date(),
                type: 'free_learning_accepted'
            });

            // Notify both users that chat is unlocked
            io.to(re).emit("chat_unlocked", {
                unlockedBy: ri,
                message: "Chat unlocked! 🎉 You can now chat freely.",
                permanent: true,
                via: 'free_learning'
            });

            io.to(ri).emit("chat_unlocked", {
                unlockedBy: re,
                message: `You unlocked chat with ${requesterName}! 🎉`,
                permanent: true,
                via: 'free_learning'
            });

            console.log(`✅ Free learning request accepted: ${re} ↔ ${ri}`);
        } catch (err) {
            console.error("❌ Accept free learning error:", err);
            socket.emit("message_error", { message: "Error accepting request", error: err.message });
        }
    });

    // ✅ NEW: Handle free learning request rejection
    socket.on("reject_free_learning_request", async ({ requesterEmail, recipientEmail, recipientName }) => {
        try {
            const re = requesterEmail?.toLowerCase();
            const ri = recipientEmail?.toLowerCase();
            if (!re || !ri) return;

            // ✅ FIX Bug 5: use $or so update works regardless of which user created the Connection
            await Connection.findOneAndUpdate(
                {
                    $or: [
                        { requesterEmail: re, receiverEmail: ri },
                        { requesterEmail: ri, receiverEmail: re },
                    ]
                },
                {
                    freeLearningStatus: 'rejected',
                    freeRequestStatus:  'rejected'
                },
                { new: true }
            );

            // Update UnlockRequest
            await UnlockRequest.findOneAndUpdate(
                { requesterEmail: re, recipientEmail: ri },
                {
                    status: 'rejected',
                    respondedAt: new Date()
                },
                { upsert: true, new: true }
            );

            // Notify requester that request was rejected
            emitWithRetry(re, "free_learning_rejected_notification", {
                from: ri,
                fromName: recipientName,
                message: `❌ Free learning request rejected. You can still upgrade to Premium for ₹99.`,
                timestamp: new Date(),
                type: 'free_learning_rejected'
            });

            console.log(`❌ Free learning request rejected: ${re} ← ${ri}`);
        } catch (err) {
            console.error("❌ Reject free learning error:", err);
            socket.emit("message_error", { message: "Error rejecting request", error: err.message });
        }
    });

    // ✅ NEW: Handle payment completion and chat unlock
    socket.on("payment_completed", async ({ requesterEmail, recipientEmail, paymentId, amount }) => {
        try {
            const re = requesterEmail?.toLowerCase();
            const ri = recipientEmail?.toLowerCase();
            if (!re || !ri) return;

            // Unlock chat for both users
            await User.updateOne(
                { email: re },
                { $addToSet: { unlockedWith: ri } }
            );
            await User.updateOne(
                { email: ri },
                { $addToSet: { unlockedWith: re } }
            );

            // Create or update UnlockRequest with payment info
            await UnlockRequest.findOneAndUpdate(
                { requesterEmail: re, recipientEmail: ri },
                {
                    status: 'accepted',
                    respondedAt: new Date(),
                    paymentProcessed: true,
                    paymentAmount: amount,
                    paymentDate: new Date(),
                    paymentId: paymentId
                },
                { upsert: true, new: true }
            );

            // Notify both users that chat is unlocked via payment
            io.to(re).emit("chat_unlocked", {
                unlockedBy: re,
                message: `✅ Payment successful! Chat unlocked. 🎉`,
                permanent: true,
                via: 'payment',
                amount: amount,
                paymentId: paymentId
            });

            io.to(ri).emit("chat_unlocked", {
                unlockedBy: re,
                message: `Chat unlocked via payment! 🎉`,
                permanent: true,
                via: 'payment',
                amount: amount
            });

            console.log(`✅ Chat unlocked via payment: ${re} → ${ri} (₹${amount})`);
        } catch (err) {
            console.error("❌ Payment completion error:", err);
            socket.emit("message_error", { message: "Error processing payment", error: err.message });
        }
    });

    socket.on("profile_visited", ({ visitorName, visitorAvatar, visitedUserEmail }) => {
        emitWithRetry(visitedUserEmail, "profile_visit_notification", {
            visitorName, visitorAvatar,
            message: `${visitorName} viewed your profile 👀`, timestamp: new Date(),
        });
    });

    socket.on("call_user",   ({ to, from, signal }) => io.to(to).emit("incoming_call",  { from, signal }));
    socket.on("answer_call", ({ to, signal })        => io.to(to).emit("call_accepted",  signal));
    socket.on("end_call",    ({ to })                => io.to(to).emit("call_ended"));

    socket.on("join_room", ({ roomId, userEmail, userName, userAvatar }) => {
        socket.join(roomId);
        io.to(roomId).emit("user_joined", { email: userEmail, name: userName, avatar: userAvatar, socketId: socket.id, timestamp: new Date() });
    });
    socket.on("webrtc_offer",         ({ offer, toSocketId, roomId })     => io.to(toSocketId).emit("webrtc_offer",         { offer, fromSocketId: socket.id, roomId }));
    socket.on("webrtc_answer",        ({ answer, toSocketId, roomId })    => io.to(toSocketId).emit("webrtc_answer",        { answer, fromSocketId: socket.id, roomId }));
    socket.on("webrtc_ice_candidate", ({ candidate, toSocketId, roomId }) => io.to(toSocketId).emit("webrtc_ice_candidate", { candidate, fromSocketId: socket.id, roomId }));
    socket.on("leave_room",           ({ roomId, userName })              => { socket.leave(roomId); io.to(roomId).emit("user_left", { socketId: socket.id, name: userName, timestamp: new Date() }); });
    socket.on("camera_toggled",       ({ roomId, enabled, userName })     => io.to(roomId).emit("camera_toggled", { socketId: socket.id, enabled, name: userName }));
    socket.on("mic_toggled",          ({ roomId, enabled, userName })     => io.to(roomId).emit("mic_toggled",    { socketId: socket.id, enabled, name: userName }));
    socket.on("get_participants",     ({ roomId }, cb)                    => { const r = io.sockets.adapter.rooms.get(roomId); if (cb) cb({ participantCount: r ? r.size : 0 }); });

    socket.on("disconnect", (reason) => {
        console.log(`🔌 Disconnected: ${socket.id} (${reason})`);
        for (const [email, socketSet] of onlineUsers.entries()) {
            if (socketSet.has(socket.id)) {
                socketSet.delete(socket.id);
                if (socketSet.size === 0) onlineUsers.delete(email);
                break;
            }
        }
        io.emit("online_users", Array.from(onlineUsers.keys()));
    });

    socket.on("error", (error) => console.error("❌ Socket error:", error));
});

httpServer.listen(process.env.PORT || 8000, () => {
    console.log(`🚀 Server running on port ${process.env.PORT || 8000}`);
});

export default app;
