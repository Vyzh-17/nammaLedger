import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.model.js';
import { hashPassword } from '../utils/crypto.js';

async function seedAdmin() {
  if (!env.SEED_ADMIN_EMAIL || !env.SEED_ADMIN_PASSWORD) {
    console.error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in .env');
    process.exit(1);
  }

  await connectDatabase();

  const email = env.SEED_ADMIN_EMAIL.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) {
    console.info(`Admin user ${email} already exists.`);
    await disconnectDatabase();
    return;
  }

  const passwordHash = await hashPassword(env.SEED_ADMIN_PASSWORD);
  await User.create({
    name: env.SEED_ADMIN_NAME || 'Admin',
    email,
    passwordHash,
    emailVerified: true,
    role: 'admin',
  });

  console.info(`Seeded initial admin user: ${email}`);
  await disconnectDatabase();
}

seedAdmin().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
