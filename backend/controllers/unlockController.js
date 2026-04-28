import UnlockRequest from '../models/UnlockRequest.js';
import User from '../models/User.js';

export const sendUnlockRequest = async (req, res) => {
  try {
    const { requesterEmail, requesterName, requesterAvatar, recipientEmail, recipientName, message } = req.body;

    if (!requesterEmail || !recipientEmail) {
      return res.status(400).json({ success: false, message: "Missing email fields" });
    }

    const existingRequest = await UnlockRequest.findOne({
      requesterEmail,
      recipientEmail,
      status: { $in: ['pending', 'accepted'] }
    });

    if (existingRequest) {
      return res.status(400).json({ 
        success: false, 
        message: existingRequest.status === 'pending' 
          ? "Request already pending" 
          : "Already unlocked with this user" 
      });
    }

    const unlockRequest = await UnlockRequest.create({
      requesterEmail,
      requesterName,
      requesterAvatar,
      recipientEmail,
      recipientName,
      message: message || null
    });

    res.json({
      success: true,
      message: "Unlock request sent",
      unlockRequest
    });

  } catch (err) {
    console.error("Send unlock request error:", err);
    res.status(500).json({ success: false, message: "Error sending request" });
  }
};

export const getPendingRequests = async (req, res) => {
  try {
    const { email } = req.query;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email required" });
    }

    const requests = await UnlockRequest.find({
      recipientEmail: email.toLowerCase(),
      status: 'pending'
    }).sort({ createdAt: -1 });

    res.json({
      success: true,
      requests,
      count: requests.length
    });

  } catch (err) {
    console.error("Get pending requests error:", err);
    res.status(500).json({ success: false, message: "Error fetching requests" });
  }
};

export const acceptUnlockRequest = async (req, res) => {
  try {
    const { requestId, recipientEmail } = req.body;

    if (!requestId || !recipientEmail) {
      return res.status(400).json({ success: false, message: "Missing fields" });
    }

    const unlockRequest = await UnlockRequest.findById(requestId);
    if (!unlockRequest) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    if (unlockRequest.status !== 'pending') {
      return res.status(400).json({ success: false, message: "Request already processed" });
    }

    unlockRequest.status = 'accepted';
    unlockRequest.respondedAt = new Date();
    await unlockRequest.save();

    await User.updateOne(
      { email: unlockRequest.requesterEmail.toLowerCase() },
      { $addToSet: { unlockedWith: unlockRequest.recipientEmail.toLowerCase() } }
    );

    await User.updateOne(
      { email: recipientEmail.toLowerCase() },
      { $addToSet: { unlockedWith: unlockRequest.requesterEmail.toLowerCase() } }
    );

    res.json({
      success: true,
      message: "Request accepted",
      unlockRequest
    });

  } catch (err) {
    console.error("Accept unlock request error:", err);
    res.status(500).json({ success: false, message: "Error accepting request" });
  }
};

export const rejectUnlockRequest = async (req, res) => {
  try {
    const { requestId } = req.body;

    if (!requestId) {
      return res.status(400).json({ success: false, message: "Request ID required" });
    }

    const unlockRequest = await UnlockRequest.findById(requestId);
    if (!unlockRequest) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    if (unlockRequest.status !== 'pending') {
      return res.status(400).json({ success: false, message: "Request already processed" });
    }

    unlockRequest.status = 'rejected';
    unlockRequest.respondedAt = new Date();
    await unlockRequest.save();

    res.json({
      success: true,
      message: "Request rejected",
      unlockRequest
    });

  } catch (err) {
    console.error("Reject unlock request error:", err);
    res.status(500).json({ success: false, message: "Error rejecting request" });
  }
};

export const checkUnlockStatus = async (req, res) => {
  try {
    const { email1, email2 } = req.query;

    if (!email1 || !email2) {
      return res.status(400).json({ success: false, message: "Both emails required" });
    }

    const e1 = email1.toLowerCase();
    const e2 = email2.toLowerCase();

    const unlockRequest = await UnlockRequest.findOne({
      $or: [
        { requesterEmail: e1, recipientEmail: e2, status: 'accepted' },
        { requesterEmail: e2, recipientEmail: e1, status: 'accepted' }
      ]
    });

    const pendingRequest = await UnlockRequest.findOne({
      requesterEmail: e1,
      recipientEmail: e2,
      status: 'pending'
    });

    const rejectedRequest = await UnlockRequest.findOne({
      requesterEmail: e1,
      recipientEmail: e2,
      status: 'rejected'
    });

    res.json({
      success: true,
      isUnlocked: !!unlockRequest,
      hasPendingRequest: !!pendingRequest,
      hasRejectedRequest: !!rejectedRequest,
      pendingRequest: pendingRequest || null,
      rejectedRequest: rejectedRequest || null
    });

  } catch (err) {
    console.error("Check unlock status error:", err);
    res.status(500).json({ success: false, message: "Error checking status" });
  }
};

export const payToUnlock = async (req, res) => {
  try {
    const { requesterEmail, recipientEmail } = req.body;

    if (!requesterEmail || !recipientEmail) {
      return res.status(400).json({ success: false, message: "Missing emails" });
    }

    const e1 = requesterEmail.toLowerCase();
    const e2 = recipientEmail.toLowerCase();

    const unlockRequest = await UnlockRequest.findOneAndUpdate(
      { requesterEmail: e1, recipientEmail: e2 },
      { status: 'accepted', respondedAt: new Date() },
      { upsert: true, new: true }
    );

    await User.updateOne(
      { email: e1 },
      { $addToSet: { unlockedWith: e2 } }
    );

    await User.updateOne(
      { email: e2 },
      { $addToSet: { unlockedWith: e1 } }
    );

    res.json({
      success: true,
      message: "Unlock purchased successfully",
      unlockRequest
    });

  } catch (err) {
    console.error("Pay to unlock error:", err);
    res.status(500).json({ success: false, message: "Error processing payment" });
  }
};