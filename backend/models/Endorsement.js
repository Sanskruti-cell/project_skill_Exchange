// FIXED FILE: backend/models/Endorsement.js
// Was named Endorsement.jsx (wrong extension — Node.js wouldn't import it as a module)
// Also added proper index to prevent duplicate endorsements

import mongoose from 'mongoose';

const endorsementSchema = new mongoose.Schema({
  endorserId: { type: String, required: true },  // email of person giving endorsement
  endorseeId: { type: String, required: true },  // MongoDB _id of person being endorsed
  skill:      { type: String, required: true },
  createdAt:  { type: Date, default: Date.now },
});

// Prevent the same person endorsing the same skill twice
endorsementSchema.index({ endorserId: 1, endorseeId: 1, skill: 1 }, { unique: true });

export default mongoose.model('Endorsement', endorsementSchema);
