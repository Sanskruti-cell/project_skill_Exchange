// backend/controllers/paymentController.js
// ✅ Dummy payment processing for ₹99 unlock

import User from '../models/User.js';
import UnlockRequest from '../models/UnlockRequest.js';

// ✅ Process dummy payment for ₹99
export const processPayment = async (req, res) => {
  try {
    const { 
      requesterEmail, 
      recipientEmail, 
      amount = 99, 
      cardNumber, 
      cardHolder,
      cardExpiry,
      cardCVV 
    } = req.body;

    // Validate required fields
    if (!requesterEmail || !recipientEmail) {
      return res.status(400).json({ 
        success: false, 
        message: "Requester email and recipient email are required" 
      });
    }

    // Validate dummy card (must be 16 digits starting with 4)
    if (!cardNumber || !/^4\d{15}$/.test(cardNumber.replace(/\s/g, ''))) {
      return res.status(400).json({ 
        success: false, 
        message: "Invalid card number. Must start with 4 and have 16 digits." 
      });
    }

    // Validate amount
    if (amount !== 99) {
      return res.status(400).json({ 
        success: false, 
        message: "Amount must be ₹99" 
      });
    }

    const re = requesterEmail.toLowerCase();
    const ri = recipientEmail.toLowerCase();

    // ✅ Simulate payment processing
    // In production, you would call actual payment gateway here
    console.log(`💳 Processing payment: ${cardHolder} - Amount: ₹${amount} - Card: ${cardNumber.slice(-4)}`);

    // ✅ Simulate 2-second processing delay
    await new Promise(resolve => setTimeout(resolve, 2000));

    // ✅ Simulate random success rate (95% success for demo)
    const isPaymentSuccessful = Math.random() < 0.95;
    
    if (!isPaymentSuccessful) {
      return res.status(402).json({ 
        success: false, 
        message: "Payment failed. Please try again." 
      });
    }

    // ✅ Create or update unlock request
    await UnlockRequest.findOneAndUpdate(
      { requesterEmail: re, recipientEmail: ri },
      { 
        status: 'accepted', 
        respondedAt: new Date(),
        paymentProcessed: true,
        paymentAmount: amount,
        paymentDate: new Date()
      },
      { upsert: true, new: true }
    );

    // ✅ Unlock chat for both users
    await User.updateOne(
      { email: re },
      { $addToSet: { unlockedWith: ri } }
    );

    await User.updateOne(
      { email: ri },
      { $addToSet: { unlockedWith: re } }
    );

    console.log(`✅ Payment successful: ${re} → ${ri}`);

    res.json({
      success: true,
      message: "Payment processed successfully! Chat unlocked.",
      paymentId: `PAY_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      transactionId: `TXN_${Date.now()}`,
      amount: amount,
      currency: 'INR',
      status: 'completed',
      requesterEmail: re,
      recipientEmail: ri
    });

  } catch (err) {
    console.error("❌ Payment processing error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Error processing payment", 
      error: err.message 
    });
  }
};

// ✅ Verify payment status
export const verifyPaymentStatus = async (req, res) => {
  try {
    const { transactionId, requesterEmail, recipientEmail } = req.query;

    if (!transactionId && (!requesterEmail || !recipientEmail)) {
      return res.status(400).json({ 
        success: false, 
        message: "Transaction ID or both emails required" 
      });
    }

    const re = requesterEmail?.toLowerCase();
    const ri = recipientEmail?.toLowerCase();

    // Check if chat is unlocked
    if (re && ri) {
      const unlockRequest = await UnlockRequest.findOne({
        requesterEmail: re,
        recipientEmail: ri,
        status: 'accepted',
        paymentProcessed: true
      });

      if (unlockRequest) {
        return res.json({
          success: true,
          isUnlocked: true,
          message: "Chat is unlocked",
          paymentStatus: 'completed',
          paymentDate: unlockRequest.paymentDate
        });
      }
    }

    res.json({
      success: true,
      isUnlocked: false,
      message: "Chat is not unlocked",
      paymentStatus: 'pending'
    });

  } catch (err) {
    console.error("❌ Verify payment error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Error verifying payment", 
      error: err.message 
    });
  }
};

// ✅ Get chat unlock status
export const getChatUnlockStatus = async (req, res) => {
  try {
    const { requesterEmail, recipientEmail } = req.query;

    if (!requesterEmail || !recipientEmail) {
      return res.status(400).json({ 
        success: false, 
        message: "Both emails required" 
      });
    }

    const re = requesterEmail.toLowerCase();
    const ri = recipientEmail.toLowerCase();

    // Check if users are unlocked with each other
    const requester = await User.findOne({ email: re });
    const recipient = await User.findOne({ email: ri });

    if (!requester || !recipient) {
      return res.status(404).json({ 
        success: false, 
        message: "User not found" 
      });
    }

    const isUnlocked = requester.unlockedWith?.includes(ri) || 
                       recipient.unlockedWith?.includes(re);

    // Check unlock request status
    const unlockRequest = await UnlockRequest.findOne({
      $or: [
        { requesterEmail: re, recipientEmail: ri },
        { requesterEmail: ri, recipientEmail: re }
      ]
    }).sort({ createdAt: -1 });

    res.json({
      success: true,
      isUnlocked: isUnlocked,
      unlockedWith: requester.unlockedWith || [],
      lastUnlockRequest: unlockRequest ? {
        status: unlockRequest.status,
        paymentProcessed: unlockRequest.paymentProcessed,
        paymentAmount: unlockRequest.paymentAmount,
        createdAt: unlockRequest.createdAt
      } : null
    });

  } catch (err) {
    console.error("❌ Get unlock status error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Error checking unlock status", 
      error: err.message 
    });
  }
};
