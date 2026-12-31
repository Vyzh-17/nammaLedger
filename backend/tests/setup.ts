import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.model.js';
import { hashPassword } from '../src/utils/crypto.js';

let mongod: MongoMemoryServer | null = null;

export const app = createApp();

export async function setupTestDb() {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);
}

export async function clearTestDb() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    const collection = collections[key];
    if (collection) {
      await collection.deleteMany({});
    }
  }
}

export async function teardownTestDb() {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
    mongod = null;
  }
}

export async function createAdminAndLogin(email = 'admin@famcalc.test', password = 'AdminPassword123!') {
  const passwordHash = await hashPassword(password);
  const admin = await User.create({
    name: 'Admin User',
    email,
    passwordHash,
    emailVerified: true,
    role: 'admin',
  });

  const agent = request.agent(app);
  const loginRes = await agent.post('/api/auth/login').send({ email, password });
  return {
    admin,
    agent,
    csrfToken: loginRes.body.csrfToken as string,
  };
}

export async function inviteAndRegisterUser(
  adminAgent: request.Agent,
  adminCsrf: string,
  userData: { name: string; email: string; password: string; role?: 'admin' | 'member' }
) {
  const inviteRes = await adminAgent
    .post('/api/invitations')
    .set('X-CSRF-Token', adminCsrf)
    .send({ email: userData.email, role: userData.role ?? 'member' });

  const rawToken = inviteRes.body.rawToken as string;
  const userAgent = request.agent(app);

  const regRes = await userAgent.post('/api/auth/register').send({
    token: rawToken,
    name: userData.name,
    email: userData.email,
    password: userData.password,
  });

  return {
    agent: userAgent,
    user: regRes.body.user,
    csrfToken: regRes.body.csrfToken as string,
    verificationToken: regRes.body.verificationToken as string,
  };
}
