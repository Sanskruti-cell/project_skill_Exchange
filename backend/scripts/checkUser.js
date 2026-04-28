import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';

await mongoose.connect(process.env.MONGODB_URI);
const user = await User.findOne({ email: 'user1@test.com' }).select('+password');
console.log('Found:', !!user);
console.log('Hash:', user?.password?.substring(0, 30));
process.exit(0);