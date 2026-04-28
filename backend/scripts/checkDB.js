import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

await mongoose.connect(process.env.MONGODB_URI);
console.log('Connected');

const col = mongoose.connection.collection('users');
const u = await col.findOne({ email: 'user1@test.com' });

console.log('Found:', !!u);

if (u) {
  console.log('Hash:', u.password?.substring(0, 20));
  const match = await bcrypt.compare('123456', u.password);
  console.log('Match:', match);
} else {
  console.log('User not in DB — seed nahi hua');
}

process.exit(0);
