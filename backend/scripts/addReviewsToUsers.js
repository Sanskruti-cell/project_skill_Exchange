import mongoose from 'mongoose';
import User from '../models/User.js';
import 'dotenv/config';

const sampleReviews = [
  {
    reviewerName: "Rahul Kumar",
    reviewerEmail: "rahul@test.com",
    rating: 5,
    comment: "Excellent collaboration experience! Very professional and responsive. Learned a lot from this person.",
    skill: "Python"
  },
  {
    reviewerName: "Priya Singh",
    reviewerEmail: "priya@test.com",
    rating: 4,
    comment: "Great teacher, very patient and explains concepts well. Would definitely learn from them again.",
    skill: "JavaScript"
  },
  {
    reviewerName: "Amit Patel",
    reviewerEmail: "amit@test.com",
    rating: 5,
    comment: "Amazing skill exchange! Very knowledgeable and helpful. Highly recommended!",
    skill: "React"
  },
  {
    reviewerName: "Neha Gupta",
    reviewerEmail: "neha@test.com",
    rating: 4,
    comment: "Good communication and clear teaching. Had a productive session together.",
    skill: "Design"
  },
  {
    reviewerName: "Vikram Sharma",
    reviewerEmail: "vikram@test.com",
    rating: 5,
    comment: "Top-tier instructor! Very knowledgeable about the subject matter. A++ experience.",
    skill: "Data Science"
  },
  {
    reviewerName: "Ananya Reddy",
    reviewerEmail: "ananya@test.com",
    rating: 4,
    comment: "Helpful and supportive. Great learning environment created. Thanks for the help!",
    skill: "Machine Learning"
  },
  {
    reviewerName: "Rohan Singh",
    reviewerEmail: "rohan@test.com",
    rating: 5,
    comment: "Perfect! Exceeded expectations. Very thorough and detail-oriented approach.",
    skill: "Node.js"
  },
  {
    reviewerName: "Divya Sharma",
    reviewerEmail: "divya@test.com",
    rating: 4,
    comment: "Good exchange! Learned practical skills. Would recommend to others.",
    skill: "UI/UX"
  },
  {
    reviewerName: "Arun Kumar",
    reviewerEmail: "arun@test.com",
    rating: 5,
    comment: "Exceptional mentor! Very clear explanations and always available to help.",
    skill: "MongoDB"
  },
  {
    reviewerName: "Shreya Verma",
    reviewerEmail: "shreya@test.com",
    rating: 4,
    comment: "Really enjoyed learning from them. Professional and dedicated.",
    skill: "Photography"
  }
];

async function addReviewsToUsers() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const users = await User.find({ onboardingCompleted: true }).limit(50);
    console.log(`\n📊 Found ${users.length} users to add reviews to`);

    if (users.length === 0) {
      console.log('❌ No users found with completed onboarding');
      process.exit(1);
    }

    let totalReviewsAdded = 0;

    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      const numReviews = Math.floor(Math.random() * 3) + 3;
      const selectedReviews = [];

      for (let j = 0; j < numReviews; j++) {
        const randomReview = sampleReviews[Math.floor(Math.random() * sampleReviews.length)];
        const daysAgo = Math.floor(Math.random() * 90);
        const reviewDate = new Date();
        reviewDate.setDate(reviewDate.getDate() - daysAgo);

        selectedReviews.push({
          ...randomReview,
          createdAt: reviewDate
        });
      }

      user.reviews = selectedReviews;
      await user.save();

      totalReviewsAdded += selectedReviews.length;
      console.log(`✅ Added ${selectedReviews.length} reviews to ${user.name}`);
    }

    console.log(`\n🎉 Successfully added ${totalReviewsAdded} reviews total!`);
    console.log('✨ Reviews are now available on user profiles\n');

    await mongoose.connection.close();
    process.exit(0);

  } catch (err) {
    console.error('❌ Error adding reviews:', err.message);
    process.exit(1);
  }
}

addReviewsToUsers();