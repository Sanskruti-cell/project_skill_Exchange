import 'dotenv/config';
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGODB_URI);
console.log('Connected');

const col = mongoose.connection.collection('users');

const u = await col.findOne({ email: 'user1@test.com' });
console.log('Found user:', !!u);
console.log('skillsHave:', u?.skillsHave);
console.log('skillsWant:', u?.skillsWant);
console.log('onboarding:', u?.onboardingCompleted);

const matches = await col.find({
  email: { $ne: 'user1@test.com' },
  onboardingCompleted: true,
  $or: [
    { skillsHave: { $in: u.skillsWant } },
    { skillsWant: { $in: u.skillsHave } }
  ]
}).toArray();

console.log('\nMatch count:', matches.length);
matches.slice(0, 5).forEach(x => console.log('-', x.email, '| have:', x.skillsHave, '| want:', x.skillsWant));

process.exit(0);
