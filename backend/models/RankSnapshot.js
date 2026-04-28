import mongoose from 'mongoose';

const rankSnapshotSchema = new mongoose.Schema(
  {
    email:     { type: String, required: true, index: true },
    rank:      { type: Number, required: true },
    score:     { type: Number, required: true },
    filter:    { type: String, default: 'alltime', enum: ['weekly', 'monthly', 'alltime'] },
    by:        { type: String, default: 'score',   enum: ['score', 'exchanges', 'reviews', 'skills'] },
    snappedAt: { type: Date,   default: Date.now,  index: true },
  },
  { collection: 'rank_snapshots' }
);

rankSnapshotSchema.index({ email: 1, filter: 1, by: 1, snappedAt: -1 });
rankSnapshotSchema.index({ snappedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export default mongoose.model('RankSnapshot', rankSnapshotSchema);
