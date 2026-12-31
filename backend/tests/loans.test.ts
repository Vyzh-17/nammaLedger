import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  clearTestDb,
  createAdminAndLogin,
  inviteAndRegisterUser,
  setupTestDb,
  teardownTestDb,
} from './setup.js';

describe('Lending & Borrowing (Loans / IOUs) & User Isolation', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('tracks lent and borrowed amounts, partial repayments, settlement, and summary totals', async () => {
    const { agent, csrfToken } = await createAdminAndLogin();

    // Lend ₹5,000 to Rahul
    const lentRes = await agent
      .post('/api/loans')
      .set('X-CSRF-Token', csrfToken)
      .send({
        direction: 'lent',
        personName: 'Rahul',
        amount: 500000,
        date: '2026-12-20T00:00:00.000Z',
        notes: 'Dinner split',
      });
    expect(lentRes.status).toBe(201);
    const lentId = lentRes.body.loan.id as string;
    expect(lentRes.body.loan.status).toBe('open');

    // Borrow ₹2,000 from Amit
    const borrowedRes = await agent
      .post('/api/loans')
      .set('X-CSRF-Token', csrfToken)
      .send({
        direction: 'borrowed',
        personName: 'Amit',
        amount: 200000,
        date: '2026-12-22T00:00:00.000Z',
      });
    expect(borrowedRes.status).toBe(201);
    const borrowedId = borrowedRes.body.loan.id as string;

    // Partial repayment of ₹2,000 from Rahul
    const repayRes = await agent
      .post(`/api/loans/${lentId}/repayments`)
      .set('X-CSRF-Token', csrfToken)
      .send({ amount: 200000, note: 'UPI part 1' });
    expect(repayRes.status).toBe(200);
    expect(repayRes.body.loan.status).toBe('partial');
    expect(repayRes.body.loan.remainingAmount).toBe(300000);

    // Over-repayment is rejected
    const overRepay = await agent
      .post(`/api/loans/${lentId}/repayments`)
      .set('X-CSRF-Token', csrfToken)
      .send({ amount: 400000 });
    expect(overRepay.status).toBe(400);

    // Summary check: ₹3,000 lent outstanding, ₹2,000 borrowed outstanding, net +₹1,000
    const listRes = await agent.get('/api/loans');
    expect(listRes.status).toBe(200);
    expect(listRes.body.summary.totalLentOutstanding).toBe(300000);
    expect(listRes.body.summary.totalBorrowedOutstanding).toBe(200000);
    expect(listRes.body.summary.netPosition).toBe(100000);

    // Mark borrowed loan settled
    const settleRes = await agent
      .post(`/api/loans/${borrowedId}/settle`)
      .set('X-CSRF-Token', csrfToken);
    expect(settleRes.status).toBe(200);
    expect(settleRes.body.loan.status).toBe('settled');
    expect(settleRes.body.loan.remainingAmount).toBe(0);
  });

  it('prevents User B from viewing, modifying, or deleting User A loan records (IDOR)', async () => {
    const { agent: userA, csrfToken: csrfA } = await createAdminAndLogin();
    const { agent: userB, csrfToken: csrfB } = await inviteAndRegisterUser(userA, csrfA, {
      name: 'User B',
      email: 'userb@famcalc.test',
      password: 'UserBPass123!',
    });

    const loanRes = await userA
      .post('/api/loans')
      .set('X-CSRF-Token', csrfA)
      .send({
        direction: 'lent',
        personName: 'Vikram',
        amount: 100000,
        date: '2026-12-25T00:00:00.000Z',
      });
    const loanId = loanRes.body.loan.id as string;

    expect((await userB.get('/api/loans')).body.loans).toHaveLength(0);
    expect(
      (
        await userB
          .put(`/api/loans/${loanId}`)
          .set('X-CSRF-Token', csrfB)
          .send({ personName: 'Hacked' })
      ).status
    ).toBe(404);
    expect(
      (
        await userB
          .post(`/api/loans/${loanId}/repayments`)
          .set('X-CSRF-Token', csrfB)
          .send({ amount: 100 })
      ).status
    ).toBe(404);
    expect(
      (await userB.delete(`/api/loans/${loanId}`).set('X-CSRF-Token', csrfB)).status
    ).toBe(404);
  });
});
