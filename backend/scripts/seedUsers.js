// backend/scripts/seedUsers.js
// Run: node scripts/seedUsers.js

import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const MONGODB_URI = process.env.MONGODB_URI;

const users = [
  // ══════════════════════════════════════════════════════
  // PREMIUM USERS — rating >= 4.0 🔒
  // ══════════════════════════════════════════════════════
  { name: "Aarav Sharma",    email: "user1@test.com",  skillsHave: ["JavaScript", "React"],             skillsWant: ["Python", "Machine Learning"],       rating: 4.2 },
  { name: "Priya Mehta",     email: "user2@test.com",  skillsHave: ["Python", "Machine Learning"],      skillsWant: ["JavaScript", "React"],              rating: 4.7 },
  { name: "Sneha Patel",     email: "user4@test.com",  skillsHave: ["UI/UX", "Figma"],                  skillsWant: ["Node.js", "JavaScript"],            rating: 4.5 },
  { name: "Ananya Joshi",    email: "user6@test.com",  skillsHave: ["React", "Node.js"],                skillsWant: ["Python", "SQL"],                    rating: 4.9 },
  { name: "Arjun Das",       email: "user9@test.com",  skillsHave: ["Machine Learning", "Python"],      skillsWant: ["Public Speaking", "Communication"], rating: 4.3 },
  { name: "Pooja Reddy",     email: "user10@test.com", skillsHave: ["Communication", "Public Speaking"],skillsWant: ["Machine Learning", "SQL"],          rating: 4.6 },
  { name: "Riya Kapoor",     email: "user12@test.com", skillsHave: ["Figma", "Photoshop"],              skillsWant: ["JavaScript", "React"],              rating: 4.8 },
  { name: "Aditya Kumar",    email: "user13@test.com", skillsHave: ["React", "UI/UX"],                  skillsWant: ["Machine Learning", "Python"],       rating: 4.0 },
  { name: "Siddharth Rao",   email: "user15@test.com", skillsHave: ["Node.js", "JavaScript"],           skillsWant: ["Communication", "Marketing"],       rating: 4.4 },
  { name: "Rahul Mishra",    email: "user18@test.com", skillsHave: ["Machine Learning", "SQL"],         skillsWant: ["UI/UX", "Figma"],                   rating: 4.5 },
  { name: "Harsh Agarwal",   email: "user20@test.com", skillsHave: ["Public Speaking", "JavaScript"],   skillsWant: ["Figma", "Photoshop"],               rating: 4.7 },
  { name: "Simran Bajaj",    email: "user23@test.com", skillsHave: ["React", "Figma"],                  skillsWant: ["SQL", "Node.js"],                   rating: 4.6 },
  { name: "Shreya Ghosh",    email: "user25@test.com", skillsHave: ["UI/UX", "Node.js"],                skillsWant: ["Python", "Marketing"],              rating: 4.3 },
  { name: "Kritika Pandey",  email: "user27@test.com", skillsHave: ["Machine Learning", "Figma"],       skillsWant: ["JavaScript", "Communication"],      rating: 4.8 },
  { name: "Aisha Khan",      email: "user29@test.com", skillsHave: ["Figma", "Python"],                 skillsWant: ["Public Speaking", "Node.js"],       rating: 4.5 },
  { name: "Lavanya Menon",   email: "user33@test.com", skillsHave: ["SQL", "UI/UX"],                    skillsWant: ["Photoshop", "Marketing"],           rating: 4.4 },
  { name: "Varun Khanna",    email: "user34@test.com", skillsHave: ["Photoshop", "JavaScript"],         skillsWant: ["SQL", "Machine Learning"],          rating: 4.7 },
  { name: "Mihir Shah",      email: "user38@test.com", skillsHave: ["React", "SQL"],                    skillsWant: ["Python", "Figma"],                  rating: 4.6 },
  { name: "Tanvi Kulkarni",  email: "user39@test.com", skillsHave: ["UI/UX", "Marketing"],              skillsWant: ["React", "SQL"],                     rating: 4.3 },

  // ══════════════════════════════════════════════════════
  // FREE USERS — rating <= 3.0 ✅
  // ══════════════════════════════════════════════════════
  { name: "Rohan Verma",     email: "user3@test.com",  skillsHave: ["Node.js", "SQL"],                  skillsWant: ["UI/UX", "Figma"],                   rating: 2.8 },
  { name: "Karan Singh",     email: "user5@test.com",  skillsHave: ["Python", "SQL"],                   skillsWant: ["React", "Node.js"],                 rating: 2.5 },
  { name: "Vikram Nair",     email: "user7@test.com",  skillsHave: ["Photoshop", "UI/UX"],              skillsWant: ["JavaScript", "Marketing"],          rating: 3.0 },
  { name: "Meera Iyer",      email: "user8@test.com",  skillsHave: ["Marketing", "Public Speaking"],    skillsWant: ["Figma", "UI/UX"],                   rating: 2.9 },
  { name: "Nikhil Gupta",    email: "user11@test.com", skillsHave: ["JavaScript", "SQL"],               skillsWant: ["Photoshop", "Figma"],               rating: 2.2 },
  { name: "Kavya Nambiar",   email: "user14@test.com", skillsHave: ["Python", "Communication"],         skillsWant: ["React", "Node.js"],                 rating: 2.7 },
  { name: "Ishaan Bose",     email: "user16@test.com", skillsHave: ["Marketing", "SQL"],                skillsWant: ["Node.js", "JavaScript"],            rating: 2.6 },
  { name: "Tanya Saxena",    email: "user17@test.com", skillsHave: ["UI/UX", "Communication"],          skillsWant: ["Python", "Machine Learning"],       rating: 3.0 },
  { name: "Divya Pillai",    email: "user19@test.com", skillsHave: ["Figma", "Marketing"],              skillsWant: ["SQL", "Machine Learning"],          rating: 2.3 },
  { name: "Naina Choudhary", email: "user21@test.com", skillsHave: ["Photoshop", "React"],              skillsWant: ["Public Speaking", "Communication"], rating: 3.1 },
  { name: "Yash Trivedi",    email: "user22@test.com", skillsHave: ["SQL", "Node.js"],                  skillsWant: ["React", "JavaScript"],              rating: 2.9 },
  { name: "Manav Jain",      email: "user24@test.com", skillsHave: ["Python", "Marketing"],             skillsWant: ["React", "UI/UX"],                   rating: 2.4 },
  { name: "Arnav Malhotra",  email: "user26@test.com", skillsHave: ["Communication", "JavaScript"],     skillsWant: ["Machine Learning", "SQL"],          rating: 3.0 },
  { name: "Dev Shankar",     email: "user28@test.com", skillsHave: ["Public Speaking", "SQL"],          skillsWant: ["Figma", "React"],                   rating: 2.1 },
  { name: "Rajat Sinha",     email: "user30@test.com", skillsHave: ["Node.js", "Marketing"],            skillsWant: ["Python", "Figma"],                  rating: 2.8 },
  { name: "Priyanka Das",    email: "user31@test.com", skillsHave: ["React", "Communication"],          skillsWant: ["Marketing", "Node.js"],             rating: 3.2 },
  { name: "Shubham Tiwari",  email: "user32@test.com", skillsHave: ["Marketing", "Photoshop"],          skillsWant: ["React", "Communication"],           rating: 2.6 },
  { name: "Deepika Nair",    email: "user35@test.com", skillsHave: ["Machine Learning", "Node.js"],     skillsWant: ["Photoshop", "JavaScript"],          rating: 2.9 },
  { name: "Akash Dubey",     email: "user36@test.com", skillsHave: ["JavaScript", "Public Speaking"],   skillsWant: ["Machine Learning", "Node.js"],      rating: 3.1 },
  { name: "Sanya Oberoi",    email: "user37@test.com", skillsHave: ["Python", "Figma"],                 skillsWant: ["JavaScript", "Public Speaking"],    rating: 2.5 },
  { name: "Abhishek Roy",    email: "user40@test.com", skillsHave: ["Node.js", "Communication"],        skillsWant: ["UI/UX", "Marketing"],               rating: 2.7 },

  // ══════════════════════════════════════════════════════
  // BEGINNER USERS — skillsHave = [] 👶 (rating 1.0–2.3)
  // ══════════════════════════════════════════════════════
  { name: "Riya Desai",      email: "user41@test.com", skillsHave: [], skillsWant: ["Python", "Machine Learning"],   rating: 1.5 },
  { name: "Om Prakash",      email: "user42@test.com", skillsHave: [], skillsWant: ["JavaScript", "React"],          rating: 1.2 },
  { name: "Neha Srivastava", email: "user43@test.com", skillsHave: [], skillsWant: ["UI/UX", "Figma"],              rating: 2.0 },
  { name: "Vivek Pandey",    email: "user44@test.com", skillsHave: [], skillsWant: ["Node.js", "SQL"],              rating: 1.8 },
  { name: "Anushka Verma",   email: "user45@test.com", skillsHave: [], skillsWant: ["Marketing", "Communication"],  rating: 1.3 },
  { name: "Sahil Mathur",    email: "user46@test.com", skillsHave: [], skillsWant: ["React", "Node.js"],            rating: 2.1 },
  { name: "Payal Gupta",     email: "user47@test.com", skillsHave: [], skillsWant: ["Photoshop", "UI/UX"],         rating: 1.6 },
  { name: "Tushar Bhatt",    email: "user48@test.com", skillsHave: [], skillsWant: ["Python", "SQL"],              rating: 1.9 },
  { name: "Shreyas Nair",    email: "user49@test.com", skillsHave: [], skillsWant: ["Machine Learning", "Python"], rating: 2.3 },
  { name: "Komal Joshi",     email: "user50@test.com", skillsHave: [], skillsWant: ["Figma", "Public Speaking"],   rating: 1.4 },
];

const seed = async () => {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('MongoDB connected\n');

    const hashedPassword = await bcrypt.hash('123456', 10);
    console.log('Password hashed\n');

    const collection = mongoose.connection.collection('users');

    let inserted = 0;
    let updated  = 0;

    for (const u of users) {
      const exists = await collection.findOne({ email: u.email });

      if (exists) {
        // UPDATE existing user — add rating, isPremium, update skills
        await collection.updateOne(
          { email: u.email },
          {
            $set: {
              skillsHave:  u.skillsHave,
              skillsWant:  u.skillsWant,
              rating:      u.rating,
              isPremium:   u.rating >= 4.0,
              updatedAt:   new Date(),
            }
          }
        );
        const tag = u.rating >= 4.0 ? '🔒 PREMIUM' : '✅ FREE';
        console.log('Updated : ' + u.email + ' | ' + u.rating + ' ' + tag);
        updated++;
        continue;
      }

      // INSERT new user
      await collection.insertOne({
        name:               u.name,
        email:              u.email,
        password:           hashedPassword,
        skillsHave:         u.skillsHave,
        skillsWant:         u.skillsWant,
        rating:             u.rating,
        isPremium:          u.rating >= 4.0,
        onboardingCompleted: u.skillsWant.length > 0,
        isNewUser:          u.skillsHave.length === 0,
        authMethod:         'email',
        trustScore:         u.rating / 5,
        isActive:           true,
        isBlocked:          false,
        createdAt:          new Date(),
        updatedAt:          new Date(),
      });

      const tag = u.skillsHave.length === 0 ? '👶 BEGINNER' : (u.rating >= 4.0 ? '🔒 PREMIUM' : '✅ FREE');
      console.log('Inserted: ' + u.email + ' | ' + u.rating + ' ' + tag);
      inserted++;
    }

    console.log('\n🎉 Done!');
    console.log('   Inserted  : ' + inserted);
    console.log('   Updated   : ' + updated);
    console.log('\n📊 Summary:');
    console.log('   🔒 Premium  (rating >= 4.0) : ' + users.filter(u => u.rating >= 4.0).length);
    console.log('   ✅ Free     (rating <= 3.0) : ' + users.filter(u => u.rating <= 3.0 && u.skillsHave.length > 0).length);
    console.log('   👶 Beginner (no skills)     : ' + users.filter(u => u.skillsHave.length === 0).length);

    process.exit(0);

  } catch (err) {
    console.error('Seed error:', err.message);
    process.exit(1);
  }
};

seed();
