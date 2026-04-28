import User from "../models/User.js";
import bcrypt from "bcryptjs";

// ═════════════════════════════════════════════════════════════════════════════
// SIGNUP
// ═════════════════════════════════════════════════════════════════════════════

export const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "All fields required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be 6+ characters" });
    }

    const userExists = await User.findOne({ email: email.toLowerCase() });
    if (userExists) {
      return res.status(400).json({ success: false, message: "Email already registered" });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password,
      authMethod: 'email',
      isNewUser: true,
      onboardingCompleted: false,
      unlockedProfiles: []
    });

    res.json({
      success: true,
      message: "Signup successful",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || null,
        skillsHave: user.skillsHave || [],
        skillsWant: user.skillsWant || [],
        level: user.level || 'Beginner',
        isNewUser: true,
        onboardingCompleted: false,
        authMethod: 'email',
        rating: user.rating,
        unlockedProfiles: user.unlockedProfiles || []
      }
    });
  } catch (err) {
    console.error("Signup error:", err);
    res.status(500).json({ success: false, message: "Signup failed" });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// LOGIN
// ═════════════════════════════════════════════════════════════════════════════

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() })
                           .select('+password +backupPassword');

    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    let passwordMatch = false;

    if (user.password) {
      passwordMatch = await bcrypt.compare(password, user.password);
    }

    if (!passwordMatch && user.backupPassword) {
      passwordMatch = await bcrypt.compare(password, user.backupPassword);
    }

    if (!passwordMatch) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    res.json({
      success: true,
      message: "Login successful",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || null,
        skillsHave: user.skillsHave || [],
        skillsWant: user.skillsWant || [],
        level: user.level || 'Beginner',
        isNewUser: user.isNewUser || false,
        onboardingCompleted: user.onboardingCompleted || false,
        authMethod: user.authMethod || 'email',
        rating: user.rating,
        unlockedProfiles: user.unlockedProfiles || []
      }
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ success: false, message: "Login failed" });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// GOOGLE LOGIN
// ═════════════════════════════════════════════════════════════════════════════

export const googleLogin = async (req, res) => {
  try {
    const { email, name, avatar, googleId, token } = req.body;

    if (!email || !googleId) {
      return res.status(400).json({ success: false, message: "Email and googleId required" });
    }

    let user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      user = await User.create({
        name: name || 'User',
        email: email.toLowerCase().trim(),
        avatar: avatar || null,
        googleId: googleId,
        authMethod: 'google',
        isNewUser: true,
        onboardingCompleted: false,
        unlockedProfiles: []
      });
    } else {
      if (!user.googleId) {
        user.googleId = googleId;
        user.authMethod = 'google';
        await user.save();
      }
    }

    res.json({
      success: true,
      message: "Google login successful",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || null,
        skillsHave: user.skillsHave || [],
        skillsWant: user.skillsWant || [],
        level: user.level || 'Beginner',
        isNewUser: user.isNewUser || false,
        onboardingCompleted: user.onboardingCompleted || false,
        authMethod: 'google',
        rating: user.rating,
        unlockedProfiles: user.unlockedProfiles || []
      }
    });
  } catch (err) {
    console.error("Google login error:", err);
    res.status(500).json({ success: false, message: "Google login failed" });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// SET BACKUP PASSWORD
// ═════════════════════════════════════════════════════════════════════════════

export const setBackupPassword = async (req, res) => {
  try {
    const { email, backupPassword } = req.body;

    if (!email || !backupPassword) {
      return res.status(400).json({ success: false, message: "Email and password required" });
    }

    if (backupPassword.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be 6+ characters" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const hashedPassword = await bcrypt.hash(backupPassword, 10);
    user.backupPassword = hashedPassword;
    user.hasBackupPassword = true;
    await user.save();

    res.json({ success: true, message: "Backup password set" });
  } catch (err) {
    console.error("Backup password error:", err);
    res.status(500).json({ success: false, message: "Failed to set backup password" });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// COMPLETE ONBOARDING
// ═════════════════════════════════════════════════════════════════════════════

export const completeOnboarding = async (req, res) => {
  try {
    const { email, skillsHave, skillsWant, level, bio } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    user.skillsHave = skillsHave || [];
    user.skillsWant = skillsWant || [];
    user.level = level || 'Beginner';
    user.bio = bio || '';
    user.onboardingCompleted = true;
    user.isNewUser = false;

    await user.save();

    res.json({
      success: true,
      message: "Onboarding completed",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar || null,
        skillsHave: user.skillsHave,
        skillsWant: user.skillsWant,
        level: user.level,
        onboardingCompleted: true,
        isNewUser: false,
        rating: user.rating,
        unlockedProfiles: user.unlockedProfiles || []
      }
    });
  } catch (err) {
    console.error("Onboarding error:", err);
    res.status(500).json({ success: false, message: "Onboarding failed" });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// GET USER
// ═════════════════════════════════════════════════════════════════════════════

export const getUser = async (req, res) => {
  try {
    const { email } = req.query;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    res.json({
      success: true,
      user: {
        _id: user._id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        skillsHave: user.skillsHave || [],
        skillsWant: user.skillsWant || [],
        level: user.level,
        bio: user.bio,
        onboardingCompleted: user.onboardingCompleted,
        hasBackupPassword: user.hasBackupPassword || false,
        rating: user.rating,
        unlockedProfiles: user.unlockedProfiles || []
      }
    });
  } catch (err) {
    console.error("Get user error:", err);
    res.status(500).json({ success: false, message: "Error fetching user" });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// GET MATCHES
// ═════════════════════════════════════════════════════════════════════════════

export const getMatches = async (req, res) => {
  try {
    const { email, limit = 50 } = req.query;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const allUsers = await User.find({
      email: { $ne: email.toLowerCase() },
      onboardingCompleted: true,
      $or: [
        { skillsHave: { $in: user.skillsWant || [] } },
        { skillsWant: { $in: user.skillsHave || [] } }
      ]
    }).limit(parseInt(limit));

    const matches = allUsers.map(u => ({
      _id:        u._id,
      email:      u.email,
      name:       u.name,
      avatar:     u.avatar,
      skillsHave: u.skillsHave || [],
      skillsWant: u.skillsWant || [],
      bio:        u.bio || '',
      level:      u.level || 'Beginner',
      experience: u.experience || 'Beginner',
      availability: u.availability || 'Flexible',
      rating:     u.rating ?? null,
      isPremium:  (u.rating || 0) > 3,
      matchScore: 0.5,
      reason:     'Skill match'
    }));

    res.json({ success: true, matches, count: matches.length });
  } catch (err) {
    console.error("Get matches error:", err);
    res.status(500).json({ success: false, message: "Error fetching matches" });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// UPDATE PROFILE
// ═════════════════════════════════════════════════════════════════════════════

export const updateProfile = async (req, res) => {
  try {
    const { email, name, bio, avatar, skillsHave, skillsWant } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: "Email required" });
    }

    const user = await User.findOneAndUpdate(
      { email: email.toLowerCase() },
      {
        ...(name       && { name }),
        ...(bio        && { bio }),
        ...(avatar     && { avatar }),
        ...(skillsHave && { skillsHave }),
        ...(skillsWant && { skillsWant })
      },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    res.json({ success: true, message: "Profile updated", user });
  } catch (err) {
    console.error("Update profile error:", err);
    res.status(500).json({ success: false, message: "Failed to update profile" });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// UNLOCK PREMIUM PROFILE (Per-Profile Purchase)
// ═════════════════════════════════════════════════════════════════════════════

export const unlockProfile = async (req, res) => {
  try {
    const { currentUserEmail, profileIdToUnlock } = req.body;

    console.log('🔓 Unlock profile request:', { currentUserEmail, profileIdToUnlock });

    if (!currentUserEmail || !profileIdToUnlock) {
      return res.status(400).json({
        success: false,
        message: "Current user email and profile ID required"
      });
    }

    // ✅ Find current logged-in user
    const currentUser = await User.findOne({ email: currentUserEmail.toLowerCase() });
    if (!currentUser) {
      return res.status(404).json({ success: false, message: "Current user not found" });
    }

    // ✅ Verify target profile exists and is premium
    const targetProfile = await User.findById(profileIdToUnlock);
    if (!targetProfile) {
      return res.status(404).json({ success: false, message: "Target profile not found" });
    }

    // ✅ Check if profile is actually premium (rating > 3)
    if (!targetProfile.rating || targetProfile.rating <= 3) {
      return res.status(400).json({
        success: false,
        message: "This is not a premium profile"
      });
    }

    // ✅ Check if already unlocked
    if (currentUser.unlockedProfiles && currentUser.unlockedProfiles.includes(profileIdToUnlock)) {
      return res.status(400).json({
        success: false,
        message: "Profile already unlocked"
      });
    }

    // ✅ Add profile to unlockedProfiles array
    if (!currentUser.unlockedProfiles) {
      currentUser.unlockedProfiles = [];
    }
    currentUser.unlockedProfiles.push(profileIdToUnlock);
    await currentUser.save();

    console.log(`✅ Profile unlocked: ${currentUserEmail} → ${targetProfile.email}`);

    res.json({
      success: true,
      message: "Profile unlocked successfully!",
      unlockedProfiles: currentUser.unlockedProfiles
    });

  } catch (err) {
    console.error("❌ Unlock profile error:", err);
    res.status(500).json({
      success: false,
      message: "Failed to unlock profile",
      error: err.message
    });
  }
};