# Innotrat Auth Backend

Node.js + Express + SQLite backend that owns **accounts and sessions only**.
Devices stay local on the phone (AsyncStorage) — this service never sees them.

## Setup

```bash
cd backend
npm install
cp .env.example .env   # then edit JWT_SECRET at minimum
npm start               # or: npm run dev (auto-restarts on file changes)
```

The server listens on `http://localhost:4000` by default (`PORT` in `.env`).
SQLite writes to `backend/data/app.db` (created automatically, gitignored).

## API

All request/response bodies are JSON.

### `POST /api/auth/register`
Body: `{ name, email, password }`
→ `201 { token, user }` or `409` if the email is already registered.

### `POST /api/auth/login`
Body: `{ email, password }`
→ `200 { token, user }` or `401` on bad credentials.

### `GET /api/auth/me`
Header: `Authorization: Bearer <token>`
→ `200 { user }`. Used to restore a session when the app reopens.

### `POST /api/auth/forgot-password`
Body: `{ email }`
→ `200 { message }`. Always returns the same generic message whether or not
the email exists, so the endpoint can't be used to enumerate accounts.

Generates a 6-digit code valid for `RESET_CODE_TTL_MINUTES` (default 10).
**No real email/SMS provider is wired up yet** — the code is logged to the
server console (`utils/mailer.js`). In non-production mode the response also
includes a `devCode` field so you can test the flow without reading server
logs. Remove that once a real provider (Resend, SendGrid, Twilio, etc.) is
plugged in.

### `POST /api/auth/reset-password`
Body: `{ email, code, newPassword }`
→ `200 { message }` on success, `400` if the code is wrong/expired/reused.

Codes are single-use: a successful reset marks the code `used` so it can't
be replayed.

## Security notes

- Passwords are hashed with bcrypt (`bcryptjs`), never stored or returned in
  plaintext.
- Reset codes are hashed the same way before hitting the database.
- Login and password-reset endpoints are rate-limited (20 requests / 15 min
  per IP) to slow down brute-forcing.
- Sessions are stateless JWTs signed with `JWT_SECRET`. Rotate that secret
  (and force re-login) if it's ever exposed.

## Not included here

Anything about devices — pairing, control, status — stays entirely on the
phone via AsyncStorage, as decided for this pivot. This backend is
intentionally narrow: accounts in, sessions out.
