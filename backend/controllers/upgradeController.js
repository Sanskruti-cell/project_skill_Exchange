// backend/controllers/upgradeController.js
// FIX: upgradeUser was setting user.isPremium = true but the schema field
//      is isPremiumUser. isPremium is only a virtual (rating > 3).
//      Now sets isPremiumUser = true which actually persists to MongoDB.

import User from '../models/User.js';
import mongoose from 'mongoose';

export const upgradeUser = async (req, res) => {
  try {
    const { userId, email } = req.body;

    if (!userId && !email) {
      return res.status(400).json({ success: false, message: 'User ID or email required' });
    }

    const query = userId ? { _id: userId } : { email: email.toLowerCase() };
    const user  = await User.findOne(query);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.isPremiumUser) {
      return res.json({ success: true, message: 'Already a Premium member', user: { isPremiumUser: true, isPremium: true } });
    }

    // ✅ FIX: set isPremiumUser (the real schema field), not isPremium (which is a virtual)
    user.isPremiumUser        = true;
    user.premiumSince         = new Date();
    user.contactAttemptsToday = 0;
    user.lastContactDate      = null;

    await user.save();

    console.log(`✅ User upgraded to Premium: ${user.email}`);

    res.json({
      success: true,
      message: 'Upgrade successful! You are now a Premium member.',
      user: {
        _id:           user._id,
        email:         user.email,
        name:          user.name,
        isPremiumUser: true,
        isPremium:     true,   // include both so frontend works regardless of which field it checks
        premiumSince:  user.premiumSince,
      }
    });
  } catch (err) {
    console.error('❌ Upgrade error:', err);
    res.status(500).json({ success: false, message: 'Upgrade failed', error: err.message });
  }
};

export const unlockProfile = async (req, res) => {
  try {
    const { currentUserEmail, profileIdToUnlock } = req.body;

    if (!currentUserEmail || !profileIdToUnlock) {
      return res.status(400).json({
        success: false,
        message: 'currentUserEmail and profileIdToUnlock are required'
      });
    }

    const currentUser = await User.findOne({ email: currentUserEmail.toLowerCase() });
    if (!currentUser) {
      return res.status(404).json({ success: false, message: 'Current user not found' });
    }

    let profileToUnlock = null;
    if (mongoose.Types.ObjectId.isValid(profileIdToUnlock)) {
      profileToUnlock = await User.findById(profileIdToUnlock);
    }
    if (!profileToUnlock) {
      profileToUnlock = await User.findOne({ email: profileIdToUnlock.toLowerCase() });
    }
    if (!profileToUnlock) {
      return res.status(404).json({ success: false, message: 'Profile not found.' });
    }

    const profileEmail = profileToUnlock.email;

    const alreadyUnlocked =
      currentUser.unlockedWith?.includes(profileEmail) ||
      currentUser.unlockedProfiles?.map(String).includes(profileToUnlock._id.toString());

    if (alreadyUnlocked) {
      return res.json({ success: true, message: 'Profile already unlocked', alreadyUnlocked: true });
    }

    await User.findByIdAndUpdate(currentUser._id, {
      $addToSet: {
        unlockedWith:     profileEmail,
        unlockedProfiles: profileToUnlock._id.toString(),
      }
    });

    await User.findByIdAndUpdate(profileToUnlock._id, {
      $addToSet: { unlockedWith: currentUserEmail.toLowerCase() }
    });

    if (req.io) {
      req.io.to(profileEmail).emit('profile_unlocked_notification', {
        unlockedBy:     currentUserEmail,
        unlockedByName: currentUser.name || currentUserEmail,
        message:        `${currentUser.name || currentUserEmail} unlocked your profile! 🔓`,
        timestamp:      new Date(),
      });
    }

    console.log(`✅ Profile unlocked: ${currentUserEmail} → ${profileEmail}`);

    res.json({
      success:         true,
      message:         'Profile unlocked successfully!',
      unlockedProfiles:[profileToUnlock._id.toString()],
      unlockedEmail:   profileEmail,
    });

  } catch (err) {
    console.error('❌ Unlock profile error:', err);
    res.status(500).json({ success: false, message: 'Failed to unlock profile.', error: err.message });
  }
};
