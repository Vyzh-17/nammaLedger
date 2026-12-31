# nammaLedger — Private Personal & Family Expense Tracker

nammaLedger is a secure, invitation-only full-stack personal expense tracking application designed for three private household accounts (yourself, your girlfriend, and your mother), with optional expense sharing, monthly budgets, savings goals, lending/borrowing tracking, and financial analytics.

---

## Key Features & Security

- **Invitation-Only Accounts**: Public registration is disabled. Only an authorized `admin` can issue expiring, single-use invitation tokens (stored as HMAC-SHA256 hashes).
- **Strong Authentication**:
  - **Argon2id** password hashing (`64 MiB` memory cost, `t=3`).
  - **Server-side sessions** stored in MongoDB with opaque 32-byte tokens hashed before storage.
  - **HTTP-only, Secure, SameSite** cookies with session rotation on login, 2FA verification, and password changes.
  - **Optional TOTP 2FA** (`otplib` + QR setup + hashed backup recovery codes).
  - **Active session management** (view devices, revoke individual sessions, log out other devices).
  - **Email verification** & **single-use expiring password reset links**.
- **API & Data Protection**:
  - **CSRF protection** (`X-CSRF-Token` tied to server-side session) on all state-changing routes.
  - **NoSQL injection protection** (recursive key sanitizer + Mongoose `sanitizeFilter` + strict Zod validation).
  - **IDOR & strict data isolation**: Every private query scopes to `req.user._id` from the server-side session.
  - **Integer paise storage**: All monetary amounts are stored as integer paise (`100 paise = ₹1`) and formatted in the Indian numbering system (`₹1,25,000`).
  - **Isolated Shared Expenses**: Sharing an expense creates a separate `SharedExpense` record visible only to selected participants without exposing your private transaction history.

---

## Local Development Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your MongoDB URI and strong random 64-char secrets
npm install
npm run seed:admin   # Creates the initial admin user from SEED_ADMIN_* in .env
npm run dev          # Starts API on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev          # Starts Vite dev server on http://localhost:5173
```

### 3. Inviting Family Members

1. Sign in as the seeded admin user.
2. Go to **Settings → Household Invitations (Admin)**.
3. Enter your girlfriend's and mother's email addresses to generate single-use invitation links.
4. Share each link (or send via configured SMTP) so they can create their private accounts.

---

## Running Automated Tests

The backend test suite uses `Vitest`, `Supertest`, and `mongodb-memory-server` to test authentication, invitations, CSRF, NoSQL injection blocking, session expiration, 2FA, budget calculations, shared expense permissions, and cross-user IDOR isolation:

```bash
cd backend
npm test
```

---

## Production Deployment Guide

### Database (MongoDB Atlas)
- Create a dedicated cluster with TLS enabled.
- Restrict Network Access (IP allowlist / VPC peering for your backend host).
- Create a least-privilege database user (`readWrite` on the `famcalc` database only).
- Enable automated daily cloud backups.

### Backend (Render / Railway / Fly.io / VPS)
- Set `NODE_ENV=production`.
- Generate strong random 64-character secrets for `SESSION_SECRET` and `PASSWORD_RESET_SECRET`.
- Set `FRONTEND_URL=https://your-vercel-app.vercel.app`.
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` for email verification & password resets.
- Build and start: `npm run build && npm start`.

### Frontend (Vercel)
- Connect the `frontend/` directory to Vercel.
- Set `VITE_API_URL=https://your-backend-api.example.com`.
- `frontend/vercel.json` is preconfigured with SPA routing rewrites and security headers.
