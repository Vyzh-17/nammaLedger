import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  clearTestDb,
  createAdminAndLogin,
  inviteAndRegisterUser,
  setupTestDb,
  teardownTestDb,
} from './setup.js';

describe('Transactions, Budgets, Shared Expenses, Savings, Analytics & IDOR Isolation', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('enforces strict user data isolation (IDOR protection) across transactions, budgets, and savings goals', async () => {
    const { agent: userA, csrfToken: csrfA } = await createAdminAndLogin();
    const { agent: userB, csrfToken: csrfB } = await inviteAndRegisterUser(userA, csrfA, {
      name: 'User B',
      email: 'userb@famcalc.test',
      password: 'UserBPass123!',
    });

    // User A creates a private transaction, budget, and savings goal
    const txRes = await userA
      .post('/api/transactions')
      .set('X-CSRF-Token', csrfA)
      .send({
        type: 'expense',
        amount: 250000, // ₹2,500.00
        category: 'Groceries',
        description: 'Weekly groceries',
        date: '2026-12-15T10:00:00.000Z',
        paymentMethod: 'UPI',
        sharingMode: 'private',
      });
    expect(txRes.status).toBe(201);
    const txId = txRes.body.transaction.id as string;

    const currentMonth = new Date().toISOString().slice(0, 7);
    const budgetRes = await userA
      .post('/api/budgets')
      .set('X-CSRF-Token', csrfA)
      .send({
        category: 'Groceries',
        monthlyLimit: 500000,
        month: currentMonth,
      });
    expect(budgetRes.status).toBe(201);
    const budgetId = budgetRes.body.budget.id as string;

    const goalRes = await userA
      .post('/api/savings')
      .set('X-CSRF-Token', csrfA)
      .send({
        name: 'Emergency Fund',
        targetAmount: 10000000,
        currentAmount: 2500000,
        targetDate: '2027-12-31T00:00:00.000Z',
      });
    expect(goalRes.status).toBe(201);
    const goalId = goalRes.body.goal.id as string;

    // User B tries to access, edit, or delete User A's resources by ID
    expect((await userB.get(`/api/transactions/${txId}`)).status).toBe(404);
    expect(
      (
        await userB
          .put(`/api/transactions/${txId}`)
          .set('X-CSRF-Token', csrfB)
          .send({ description: 'Hacked' })
      ).status
    ).toBe(404);
    expect(
      (await userB.delete(`/api/transactions/${txId}`).set('X-CSRF-Token', csrfB)).status
    ).toBe(404);

    expect(
      (
        await userB
          .put(`/api/budgets/${budgetId}`)
          .set('X-CSRF-Token', csrfB)
          .send({ monthlyLimit: 100 })
      ).status
    ).toBe(404);
    expect((await userB.delete(`/api/budgets/${budgetId}`).set('X-CSRF-Token', csrfB)).status).toBe(404);

    expect(
      (
        await userB
          .put(`/api/savings/${goalId}`)
          .set('X-CSRF-Token', csrfB)
          .send({ currentAmount: 0 })
      ).status
    ).toBe(404);
    expect((await userB.delete(`/api/savings/${goalId}`).set('X-CSRF-Token', csrfB)).status).toBe(404);

    // User B's lists and analytics remain empty
    expect((await userB.get('/api/transactions')).body.transactions).toHaveLength(0);
    expect((await userB.get('/api/budgets')).body.budgets).toHaveLength(0);
    expect((await userB.get('/api/savings')).body.goals).toHaveLength(0);
    expect((await userB.get('/api/analytics/overview')).body.totalExpense).toBe(0);
  });

  it('computes budgets from actual expenses only and validates integer paise', async () => {
    const { agent, csrfToken } = await createAdminAndLogin();
    const month = new Date().toISOString().slice(0, 7);
    const todayIso = new Date().toISOString();

    // Floating point amount should be rejected
    const floatRes = await agent
      .post('/api/transactions')
      .set('X-CSRF-Token', csrfToken)
      .send({
        type: 'expense',
        amount: 125.5,
        category: 'Food',
        description: 'Lunch',
        date: todayIso,
        paymentMethod: 'UPI',
      });
    expect(floatRes.status).toBe(400);

    // Add income (must NOT count against budgets)
    await agent
      .post('/api/transactions')
      .set('X-CSRF-Token', csrfToken)
      .send({
        type: 'income',
        amount: 1000000, // ₹10,000
        category: 'Salary',
        description: 'Monthly salary',
        date: todayIso,
        paymentMethod: 'Bank Transfer',
      });

    // Add expense
    await agent
      .post('/api/transactions')
      .set('X-CSRF-Token', csrfToken)
      .send({
        type: 'expense',
        amount: 450000, // ₹4,500
        category: 'Food',
        description: 'Dinner',
        date: todayIso,
        paymentMethod: 'UPI',
      });

    // Set Food budget to ₹5,000 (500000 paise) -> 90% => warning
    const budgetRes = await agent
      .post('/api/budgets')
      .set('X-CSRF-Token', csrfToken)
      .send({ category: 'Food', monthlyLimit: 500000, month });

    expect(budgetRes.status).toBe(201);
    expect(budgetRes.body.budget.spent).toBe(450000);
    expect(budgetRes.body.budget.remaining).toBe(50000);
    expect(budgetRes.body.budget.percentage).toBe(90);
    expect(budgetRes.body.budget.status).toBe('warning');
  });

  it('enforces shared expense participant permissions and isolates uninvited users', async () => {
    const { agent: creator, csrfToken: creatorCsrf } = await createAdminAndLogin();
    const { agent: participant, csrfToken: participantCsrf, user: participantUser } =
      await inviteAndRegisterUser(creator, creatorCsrf, {
        name: 'Girlfriend',
        email: 'gf@famcalc.test',
        password: 'GfPassword123!',
      });
    const { agent: outsider, csrfToken: outsiderCsrf } = await inviteAndRegisterUser(
      creator,
      creatorCsrf,
      {
        name: 'Mom',
        email: 'mom@famcalc.test',
        password: 'MomPassword123!',
      }
    );

    // Creator shares an expense with Girlfriend (read-only), NOT with Mom
    const createRes = await creator
      .post('/api/shared-expenses')
      .set('X-CSRF-Token', creatorCsrf)
      .send({
        title: 'Electricity Bill',
        amount: 320000,
        category: 'Bills',
        date: '2026-12-10T00:00:00.000Z',
        description: 'December bill',
        participants: [{ userId: participantUser.id, canEdit: false }],
      });
    expect(createRes.status).toBe(201);
    const sharedId = createRes.body.sharedExpense.id as string;

    // Participant can view
    const viewRes = await participant.get(`/api/shared-expenses/${sharedId}`);
    expect(viewRes.status).toBe(200);
    expect(viewRes.body.sharedExpense.title).toBe('Electricity Bill');

    // Read-only participant cannot edit or delete
    const editFail = await participant
      .put(`/api/shared-expenses/${sharedId}`)
      .set('X-CSRF-Token', participantCsrf)
      .send({ title: 'Changed' });
    expect(editFail.status).toBe(403);

    const deleteFail = await participant
      .delete(`/api/shared-expenses/${sharedId}`)
      .set('X-CSRF-Token', participantCsrf);
    expect(deleteFail.status).toBe(403);

    // Outsider (Mom) cannot view or edit at all
    expect((await outsider.get(`/api/shared-expenses/${sharedId}`)).status).toBe(404);
    expect((await outsider.get('/api/shared-expenses')).body.sharedExpenses).toHaveLength(0);
    expect(
      (
        await outsider
          .put(`/api/shared-expenses/${sharedId}`)
          .set('X-CSRF-Token', outsiderCsrf)
          .send({ title: 'Nope' })
      ).status
    ).toBe(404);

    // Creator can delete
    const deleteOk = await creator
      .delete(`/api/shared-expenses/${sharedId}`)
      .set('X-CSRF-Token', creatorCsrf);
    expect(deleteOk.status).toBe(200);
  });
});
