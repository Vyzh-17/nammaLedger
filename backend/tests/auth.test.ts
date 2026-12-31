import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { authenticator } from 'otplib';
import request from 'supertest';
import { Session } from '../src/models/Session.model.js';
import {
  app,
  clearTestDb,
  createAdminAndLogin,
  inviteAndRegisterUser,
  setupTestDb,
  teardownTestDb,
} from './setup.js';

describe('Authentication, Invitations, Sessions & Security', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('blocks public registration without a valid invitation token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      token: 'nonexistent-random-token-123456',
      name: 'Stranger',
      email: 'stranger@example.com',
      password: 'StrongPassword123!',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INVITATION');
  });

  it('allows admin to invite a user, register, verify email, and prevents token reuse', async () => {
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAndLogin();

    const inviteRes = await adminAgent
      .post('/api/invitations')
      .set('X-CSRF-Token', adminCsrf)
      .send({ email: 'mother@famcalc.test', role: 'member' });

    expect(inviteRes.status).toBe(201);
    const rawToken = inviteRes.body.rawToken as string;
    expect(rawToken).toBeTruthy();

    // Register with mismatched email fails
    const badEmailReg = await request(app).post('/api/auth/register').send({
      token: rawToken,
      name: 'Mom',
      email: 'other@famcalc.test',
      password: 'MomPassword123!',
    });
    expect(badEmailReg.status).toBe(400);

    // Valid registration
    const regAgent = request.agent(app);
    const regRes = await regAgent.post('/api/auth/register').send({
      token: rawToken,
      name: 'Mom',
      email: 'mother@famcalc.test',
      password: 'MomPassword123!',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.email).toBe('mother@famcalc.test');
    expect(regRes.body.user.passwordHash).toBeUndefined();

    // Verify email
    const verifyRes = await regAgent
      .post('/api/auth/verify-email')
      .send({ token: regRes.body.verificationToken });
    expect(verifyRes.status).toBe(200);

    const meRes = await regAgent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.emailVerified).toBe(true);

    // Non-admin cannot create invitations
    const memberInvite = await regAgent
      .post('/api/invitations')
      .set('X-CSRF-Token', regRes.body.csrfToken)
      .send({ email: 'someone@famcalc.test', role: 'member' });
    expect(memberInvite.status).toBe(403);

    // Token cannot be reused
    const reuseRes = await request(app).post('/api/auth/register').send({
      token: rawToken,
      name: 'Mom Again',
      email: 'mother@famcalc.test',
      password: 'MomPassword123!',
    });
    expect(reuseRes.status).toBe(400);
  });

  it('enforces generic login errors, CSRF protection, and NoSQL injection blocking', async () => {
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAndLogin();

    // Wrong password vs non-existent user return identical generic error
    const badPass = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@famcalc.test', password: 'WrongPassword123!' });
    const badUser = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@famcalc.test', password: 'WrongPassword123!' });

    expect(badPass.status).toBe(401);
    expect(badUser.status).toBe(401);
    expect(badPass.body.error.message).toBe(badUser.body.error.message);

    // CSRF protection blocks state-changing request without X-CSRF-Token
    const noCsrf = await adminAgent
      .post('/api/invitations')
      .send({ email: 'gf@famcalc.test', role: 'member' });
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.error.code).toBe('CSRF_ERROR');

    // CSRF protection blocks wrong X-CSRF-Token
    const badCsrf = await adminAgent
      .post('/api/invitations')
      .set('X-CSRF-Token', 'wrong-token')
      .send({ email: 'gf@famcalc.test', role: 'member' });
    expect(badCsrf.status).toBe(403);

    // NoSQL injection payload is rejected
    const nosqlRes = await request(app)
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: 'password' });
    expect(nosqlRes.status).toBe(400);
    expect(nosqlRes.body.error.code).toBe('INVALID_INPUT');

    // Valid CSRF works
    const okInvite = await adminAgent
      .post('/api/invitations')
      .set('X-CSRF-Token', adminCsrf)
      .send({ email: 'gf@famcalc.test', role: 'member' });
    expect(okInvite.status).toBe(201);
  });

  it('supports password reset, invalidates existing sessions, and handles session expiration', async () => {
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAndLogin();
    const { agent: gfAgent } = await inviteAndRegisterUser(adminAgent, adminCsrf, {
      name: 'Girlfriend',
      email: 'gf@famcalc.test',
      password: 'GfPassword123!',
    });

    // Request password reset
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'gf@famcalc.test' });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.resetToken as string;

    // Reset password
    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      password: 'NewGfPassword123!',
    });
    expect(resetRes.status).toBe(200);

    // Old session is invalidated
    const oldSessionMe = await gfAgent.get('/api/auth/me');
    expect(oldSessionMe.status).toBe(401);

    // Single-use reset token cannot be reused
    const reuseReset = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      password: 'AnotherPassword123!',
    });
    expect(reuseReset.status).toBe(400);

    // Login with new password works
    const newAgent = request.agent(app);
    const loginRes = await newAgent.post('/api/auth/login').send({
      email: 'gf@famcalc.test',
      password: 'NewGfPassword123!',
    });
    expect(loginRes.status).toBe(200);

    // Force session expiration in DB and verify rejection
    await Session.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const expiredRes = await newAgent.get('/api/auth/me');
    expect(expiredRes.status).toBe(401);
  });

  it('supports TOTP 2FA setup, login verification, and active session revocation', async () => {
    const { agent: adminAgent, csrfToken: adminCsrf } = await createAdminAndLogin();

    // Setup 2FA
    const setupRes = await adminAgent
      .post('/api/auth/2fa/setup')
      .set('X-CSRF-Token', adminCsrf);
    expect(setupRes.status).toBe(200);
    const secret = setupRes.body.manualSecret as string;

    const code = authenticator.generate(secret);
    const enableRes = await adminAgent
      .post('/api/auth/2fa/enable')
      .set('X-CSRF-Token', adminCsrf)
      .send({ code });
    expect(enableRes.status).toBe(200);
    expect(enableRes.body.backupCodes).toHaveLength(8);

    // Login from second device requires 2FA verification
    const secondDevice = request.agent(app);
    const login2Res = await secondDevice.post('/api/auth/login').send({
      email: 'admin@famcalc.test',
      password: 'AdminPassword123!',
    });
    expect(login2Res.status).toBe(200);
    expect(login2Res.body.twoFactorRequired).toBe(true);

    // Protected routes blocked while 2FA pending
    const blockedTx = await secondDevice.get('/api/transactions');
    expect(blockedTx.status).toBe(401);
    expect(blockedTx.body.error.code).toBe('TWO_FACTOR_REQUIRED');

    // Verify 2FA
    const code2 = authenticator.generate(secret);
    const verify2fa = await secondDevice
      .post('/api/auth/2fa/verify')
      .set('X-CSRF-Token', login2Res.body.csrfToken)
      .send({ code: code2 });
    expect(verify2fa.status).toBe(200);

    // Now protected routes succeed
    const allowedTx = await secondDevice.get('/api/transactions');
    expect(allowedTx.status).toBe(200);

    // List sessions shows 2 active sessions; revoke others from secondDevice
    const sessionsRes = await secondDevice.get('/api/auth/sessions');
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.sessions.length).toBe(2);

    const revokeOthers = await secondDevice
      .delete('/api/auth/sessions/others')
      .set('X-CSRF-Token', verify2fa.body.csrfToken);
    expect(revokeOthers.status).toBe(200);

    // First device is now logged out
    const firstMe = await adminAgent.get('/api/auth/me');
    expect(firstMe.status).toBe(401);
  });
});
