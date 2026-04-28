import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  reviewerId: { type: String, required: true },   // who wrote it
  reviewerName: { type: String },
  reviewerAvatar: { type: String },
  revieweeId: { type: String, required: true },   // who is being reviewed
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true },
  skill: { type: String },
  createdAt: { type: Date, default: Date.now },
});

const Review = mongoose.model("Review", reviewSchema);
export default Review;