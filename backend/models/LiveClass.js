import mongoose from "mongoose";

const liveClassSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  skill: { type: String, required: true },
  date: { type: String, required: true },
  time: { type: String, required: true },
  duration: { type: String, required: true },
  meetLink: { type: String, required: true },
  maxCapacity: { type: Number, default: 20 },
  enrolledCount: { type: Number, default: 0 },
  enrolledUsers: { type: [String], default: [] },
  hostEmail: { type: String, required: true },
  hostName: { type: String },
  hostAvatar: { type: String },
  createdAt: { type: Date, default: Date.now },
});

const LiveClass = mongoose.model("LiveClass", liveClassSchema);
export default LiveClass;