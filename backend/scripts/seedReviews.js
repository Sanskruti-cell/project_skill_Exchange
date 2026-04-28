// backend/scripts/seedReviews.js
// Run: node scripts/seedReviews.js

import 'dotenv/config';
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGODB_URI);
console.log('✅ MongoDB connected\n');

const usersCol   = mongoose.connection.collection('users');
const reviewsCol = mongoose.connection.collection('reviews');

const users = await usersCol.find({ email: /@test\.com$/ }).toArray();
console.log(`Found ${users.length} users\n`);

const templates = [
  { rating: 5, comment: 'Amazing teacher! Explained everything clearly and patiently.' },
  { rating: 5, comment: 'Super helpful session. Learned so much in just one hour!' },
  { rating: 4, comment: 'Great communicator, very knowledgeable. Would connect again.' },
  { rating: 4, comment: 'Really enjoyed the exchange. Friendly and professional.' },
  { rating: 5, comment: 'One of the best skill exchange sessions I have had.' },
  { rating: 3, comment: 'Decent session. Could be more structured but overall helpful.' },
  { rating: 4, comment: 'Solid skills and great attitude. Made complex topics easy.' },
  { rating: 5, comment: 'Fantastic experience! Came prepared with real project examples.' },
  { rating: 4, comment: 'Very responsive and patient. Would recommend to anyone.' },
  { rating: 3, comment: 'Good enough. Some topics need more depth but was useful.' },
  { rating: 5, comment: 'Exceeded expectations! Super creative and insightful.' },
  { rating: 4, comment: 'Friendly, on time, and knowledgeable. Great exchange.' },
];

const names = [
  'Anika Sharma', 'Raj Patel', 'Preethi Kumar', 'Aryan Singh', 'Meghna Das',
  'Kabir Mehta', 'Zara Khan', 'Rohan Nair', 'Sneha Gupta', 'Dev Trivedi',
  'Isha Verma', 'Nikhil Bose', 'Tanvi Joshi', 'Omkar Pillai', 'Riya Saxena',
];

let inserted = 0;

for (const user of users) {
  const existing = await reviewsCol.countDocuments({ revieweeId: user._id.toString() });
  if (existing >= 2) {
    console.log(`⏭  Skipping ${user.email} — already has reviews`);
    continue;
  }

  const count  = 2 + Math.floor(Math.random() * 3);
  const skills = user.skillsHave?.length > 0 ? user.skillsHave : ['General'];

  for (let i = 0; i < count; i++) {
    const t    = templates[Math.floor(Math.random() * templates.length)];
    const name = names[Math.floor(Math.random() * names.length)];
    const skill = skills[Math.floor(Math.random() * skills.length)];
    const date  = new Date(Date.now() - Math.floor(Math.random() * 60) * 86400000);

    await reviewsCol.insertOne({
      revieweeId:     user._id.toString(),
      reviewerId:     `reviewer_${Math.random().toString(36).substr(2,6)}@test.com`,
      reviewerName:   name,
      reviewerAvatar: null,
      skill,
      rating:         t.rating,
      comment:        t.comment,
      createdAt:      date,
      updatedAt:      date,
    });
    inserted++;
  }
  console.log(`✅ ${user.email} — added ${count} reviews`);
}

console.log(`\n🎉 Done! Total inserted: ${inserted}`);
process.exit(0);
