import User from "../models/User.js";

export const getReviews = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ success: false, message: "User ID required" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const reviews = user.reviews || [];

    res.json({
      success: true,
      reviews,
      count: reviews.length,
      averageRating: reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : null
    });

  } catch (err) {
    console.error("Get reviews error:", err);
    res.status(500).json({ success: false, message: "Error fetching reviews" });
  }
};

export const createReview = async (req, res) => {
  try {
    const { userId, reviewerName, reviewerEmail, reviewerAvatar, rating, comment, skill } = req.body;

    if (!userId || !reviewerName || !rating || !comment) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const review = {
      reviewerName,
      reviewerEmail: reviewerEmail || null,
      reviewerAvatar: reviewerAvatar || null,
      rating: parseInt(rating),
      comment: comment.trim(),
      skill: skill || null,
      createdAt: new Date()
    };

    if (!user.reviews) {
      user.reviews = [];
    }

    user.reviews.push(review);
    await user.save();

    res.json({
      success: true,
      message: "Review added successfully",
      review
    });

  } catch (err) {
    console.error("Create review error:", err);
    res.status(500).json({ success: false, message: "Error creating review" });
  }
};

export const deleteReview = async (req, res) => {
  try {
    const { userId, reviewIndex } = req.body;

    if (!userId || reviewIndex === undefined) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (!user.reviews || !user.reviews[reviewIndex]) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    user.reviews.splice(reviewIndex, 1);
    await user.save();

    res.json({ success: true, message: "Review deleted successfully" });

  } catch (err) {
    console.error("Delete review error:", err);
    res.status(500).json({ success: false, message: "Error deleting review" });
  }
};