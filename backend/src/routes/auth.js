const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const rateLimit = require("express-rate-limit");

const db = require("../db");
const { signToken } = require("../utils/jwt");
const { sendResetCode } = require("../utils/mailer");
const { requireAuth } = require("../middleware/auth");
const {
  enrollFace,
  verifyFace,
  FaceServiceError,
  identifyFace,
} = require("../utils/faceService");

const router = express.Router();

const RESET_CODE_TTL_MINUTES = Number(process.env.RESET_CODE_TTL_MINUTES || 10);
const SALT_ROUNDS = 10;

// Applies to the endpoints someone could use to brute-force a password or
// spam reset codes. Generous enough for normal use, tight enough to matter.
// const authLimiter = rateLimit({
//   windowMs: 15 * 60 * 1000,
//   limit: 20,
//   standardHeaders: true,
//   legacyHeaders: false,
//   message: { error: "Too many attempts. Please try again later." },
// });

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "production" ? 20 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again later." },
});

function toPublicUser(row) {
  return {
    name: row.name,
    email: row.email,
    mobile: row.mobile || undefined,
    accountId: row.account_id,
    faceEnrolled: !!row.face_enrolled,
  };
}

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeMobile(mobile) {
  const cleaned = String(mobile || "").replace(/[\s-]/g, "");
  return /^\+?\d{10,15}$/.test(cleaned) ? cleaned : null;
}

function generateAccountId() {
  return `ACC-${Date.now().toString().slice(-8)}${crypto
    .randomInt(0, 99)
    .toString()
    .padStart(2, "0")}`;
}

function generateResetCode() {
  // 6-digit numeric code, e.g. "042917"
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

// ---------------------------------------------------------------------------
// POST /api/auth/register
// ---------------------------------------------------------------------------
router.post("/register", authLimiter, (req, res) => {
  const { name, email, password, mobile } = req.body || {};

  // if (!name || !email || !password) {
  //   return res.status(400).json({ error: "Name, email, and password are required." });
  // }

  if (!name || !email || !password || !mobile) {
    return res
      .status(400)
      .json({ error: "Name, email, mobile number and password are required." });
  }
  const cleanMobile = normalizeMobile(mobile);
  if (!cleanMobile) {
    return res
      .status(400)
      .json({ error: "Please enter a valid mobile number." });
  }

  if (!isValidEmail(email)) {
    return res
      .status(400)
      .json({ error: "Please enter a valid email address." });
  }
  if (String(password).length < 6) {
    return res
      .status(400)
      .json({ error: "Password must be at least 6 characters." });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: "This email is already registered." });
  }

  const passwordHash = bcrypt.hashSync(String(password), SALT_ROUNDS);
  const accountId = generateAccountId();

  // const info = db
  //   .prepare(
  //     `INSERT INTO users (account_id, name, email, password_hash)
  //      VALUES (?, ?, ?, ?)`
  //   )
  //   .run(accountId, String(name).trim(), cleanEmail, passwordHash);

    const info = db
    .prepare(
      `INSERT INTO users (account_id, name, email, password_hash, mobile)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(accountId, String(name).trim(), cleanEmail, passwordHash, cleanMobile);

  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(info.lastInsertRowid);
  const token = signToken({ userId: user.id, email: user.email });

  return res.status(201).json({ token, user: toPublicUser(user) });
});

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
router.post("/login", authLimiter, (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const user = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(cleanEmail);

  // Same error whether the email is unknown or the password is wrong, so we
  // don't leak which emails are registered.
  const invalidMessage = "Incorrect email or password.";
  if (!user) {
    return res.status(401).json({ error: invalidMessage });
  }

  const matches = bcrypt.compareSync(String(password), user.password_hash);
  if (!matches) {
    return res.status(401).json({ error: invalidMessage });
  }

  const token = signToken({ userId: user.id, email: user.email });
  return res.json({ token, user: toPublicUser(user) });
});

// ---------------------------------------------------------------------------
// GET /api/auth/me  (used to restore a session from a stored token)
// ---------------------------------------------------------------------------
router.get("/me", requireAuth, (req, res) => {
  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(req.user.userId);
  if (!user) {
    return res.status(404).json({ error: "Account no longer exists." });
  }
  return res.json({ user: toPublicUser(user) });
});


router.put("/profile", requireAuth, (req, res) => {
  const { name, mobile } = req.body || {};

  const cleanName = String(name || "").trim();
  if (!cleanName) {
    return res.status(400).json({ error: "Name is required." });
  }
  const cleanMobile = normalizeMobile(mobile);
  if (!cleanMobile) {
    return res.status(400).json({ error: "Please enter a valid mobile number." });
  }

  const result = db
    .prepare("UPDATE users SET name = ?, mobile = ? WHERE id = ?")
    .run(cleanName, cleanMobile, req.user.userId);
  if (result.changes === 0) {
    return res.status(404).json({ error: "Account no longer exists." });
  }

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.userId);
  return res.json({ user: toPublicUser(user) });
});

// ---------------------------------------------------------------------------
// POST /api/auth/forgot-password  (step 1: request a reset code)
// ---------------------------------------------------------------------------
router.post("/forgot-password", authLimiter, (req, res) => {
  const { email } = req.body || {};
  if (!email || !isValidEmail(email)) {
    return res
      .status(400)
      .json({ error: "Please enter a valid email address." });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const user = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(cleanEmail);

  // Always respond with the same generic message, whether or not the email
  // exists, so this endpoint can't be used to check who has an account.
  const genericResponse = {
    message: "If that email is registered, a reset code has been sent.",
  };

  if (!user) {
    return res.json(genericResponse);
  }

  const code = generateResetCode();
  const codeHash = bcrypt.hashSync(code, SALT_ROUNDS);
  const expiresAt = Date.now() + RESET_CODE_TTL_MINUTES * 60 * 1000;

  db.prepare(
    `INSERT INTO password_resets (email, code_hash, expires_at)
     VALUES (?, ?, ?)`
  ).run(cleanEmail, codeHash, expiresAt);

  sendResetCode(cleanEmail, code);

  // In dev mode (no real email/SMS provider wired up) we echo the code back
  // so the flow is testable end-to-end. Remove `devCode` once a real
  // provider is plugged into utils/mailer.js.
  const isDev = (process.env.NODE_ENV || "development") !== "production";
  return res.json(
    isDev ? { ...genericResponse, devCode: code } : genericResponse
  );
});

// ---------------------------------------------------------------------------
// POST /api/auth/reset-password  (step 2: confirm code + set new password)
// ---------------------------------------------------------------------------
router.post("/reset-password", authLimiter, (req, res) => {
  const { email, code, newPassword } = req.body || {};

  if (!email || !code || !newPassword) {
    return res
      .status(400)
      .json({ error: "Email, code, and new password are required." });
  }
  if (String(newPassword).length < 6) {
    return res
      .status(400)
      .json({ error: "Password must be at least 6 characters." });
  }

  const cleanEmail = String(email).trim().toLowerCase();

  const reset = db
    .prepare(
      `SELECT * FROM password_resets
       WHERE email = ? AND used = 0
       ORDER BY id DESC LIMIT 1`
    )
    .get(cleanEmail);

  if (!reset || reset.expires_at < Date.now()) {
    return res
      .status(400)
      .json({
        error: "That code is invalid or has expired. Request a new one.",
      });
  }

  const matches = bcrypt.compareSync(String(code), reset.code_hash);
  if (!matches) {
    return res.status(400).json({ error: "That code is incorrect." });
  }

  const user = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(cleanEmail);
  if (!user) {
    return res.status(404).json({ error: "Account no longer exists." });
  }

  const passwordHash = bcrypt.hashSync(String(newPassword), SALT_ROUNDS);
  const tx = db.transaction(() => {
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      passwordHash,
      user.id
    );
    db.prepare("UPDATE password_resets SET used = 1 WHERE id = ?").run(
      reset.id
    );
  });
  tx();

  return res.json({ message: "Password updated. Please log in." });
});

// ---------------------------------------------------------------------------
// POST /api/auth/face-enroll  (save the logged-in user's face for face login)
// Requires a normal, already-authenticated session - enrolling a face is a
// change to an existing account, not a way to create or access one, so it
// must not be reachable without already being logged in.
// ---------------------------------------------------------------------------
router.post("/face-enroll", authLimiter, requireAuth, async (req, res) => {
  const { image_base64 } = req.body || {};
  if (!image_base64) {
    return res.status(400).json({ error: "image_base64 is required." });
  }

  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(req.user.userId);
  if (!user) {
    return res.status(404).json({ error: "Account no longer exists." });
  }

  try {
    const result = await enrollFace(user.account_id, image_base64);
    db.prepare("UPDATE users SET face_enrolled = 1 WHERE id = ?").run(user.id);
    return res.status(201).json({ status: "success", samples: result.samples });
  } catch (err) {
    // Note: Express 4 does not forward async-thrown errors to the central
    // error handler on its own, so every failure path here must respond
    // itself rather than rethrow.
    if (err instanceof FaceServiceError) {
      return res.status(err.status || 502).json({ error: err.message });
    }
    console.error(err);
    return res
      .status(500)
      .json({ error: "Something went wrong enrolling your face." });
  }
});

// ---------------------------------------------------------------------------
// DELETE /api/auth/face-enroll  (turn face login back off / clear samples)
// ---------------------------------------------------------------------------
router.delete("/face-enroll", requireAuth, async (req, res) => {
  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(req.user.userId);
  if (!user) {
    return res.status(404).json({ error: "Account no longer exists." });
  }

  try {
    await callFaceServiceDelete(user.account_id);
  } catch {
    // Even if the face service is unreachable, still turn face login off on
    // our side so the person isn't stuck relying on a service that's down.
  }
  db.prepare("UPDATE users SET face_enrolled = 0 WHERE id = ?").run(user.id);
  return res.json({ status: "success", message: "Face login turned off." });
});

function callFaceServiceDelete(subjectId) {
  const base = process.env.FACE_SERVICE_URL || "http://localhost:5000";
  return fetch(`${base}/enroll/${encodeURIComponent(subjectId)}`, {
    method: "DELETE",
  });
}

// ---------------------------------------------------------------------------
// POST /api/auth/face-login  (log in with a face instead of a password)
// ---------------------------------------------------------------------------
// router.post("/face-login", authLimiter, async (req, res) => {
//   const { email, image_base64 } = req.body || {};
//   if (!email || !image_base64) {
//     return res.status(400).json({ error: "Email and image_base64 are required." });
//   }

//   const cleanEmail = String(email).trim().toLowerCase();
//   const user = db.prepare("SELECT * FROM users WHERE email = ?").get(cleanEmail);

//   // Same generic message whether the account doesn't exist or just hasn't
//   // set up face login, so this can't be used to enumerate accounts either.
//   const notSetUpMessage = "Face login isn't set up for this account.";
//   if (!user || !user.face_enrolled) {
//     return res.status(401).json({ error: notSetUpMessage });
//   }

//   try {
//     const result = await verifyFace(user.account_id, image_base64);
//     if (!result.match) {
//       return res.status(401).json({ error: "Face not recognized." });
//     }
//   } catch (err) {
//     if (err instanceof FaceServiceError) {
//       return res.status(err.status || 502).json({ error: err.message });
//     }
//     console.error(err);
//     return res.status(500).json({ error: "Something went wrong verifying your face." });
//   }

//   const token = signToken({ userId: user.id, email: user.email });
//   return res.json({ token, user: toPublicUser(user) });
// });

router.post("/face-login", authLimiter, async (req, res) => {
  const { email, image_base64 } = req.body || {};
  if (!image_base64) {
    return res.status(400).json({ error: "image_base64 is required." });
  }

  let user = null;

  try {
    if (email) {
      const cleanEmail = String(email).trim().toLowerCase();
      user = db.prepare("SELECT * FROM users WHERE email = ?").get(cleanEmail);

      if (!user || !user.face_enrolled) {
        return res
          .status(401)
          .json({ error: "Face login isn't set up for this account." });
      }
      const result = await verifyFace(user.account_id, image_base64);
      if (!result.match) {
        return res.status(401).json({ error: "Face not recognized." });
      }
    } else {
      const result = await identifyFace(image_base64);
      if (!result.match || !result.subject_id) {
        return res.status(401).json({
          error: result.ambiguous
            ? "Couldn't tell who this is. Try again in better light, or log in with email."
            : "Face not recognized. Log in with email, or set up face login in your profile.",
        });
      }
      user = db
        .prepare("SELECT * FROM users WHERE account_id = ?")
        .get(result.subject_id);
      if (!user || !user.face_enrolled) {
        return res.status(401).json({ error: "Face not recognized." });
      }
    }
  } catch (err) {
    if (err instanceof FaceServiceError) {
      return res.status(err.status || 502).json({ error: err.message });
    }
    console.error(err);
    return res
      .status(500)
      .json({ error: "Something went wrong verifying your face." });
  }

  const token = signToken({ userId: user.id, email: user.email });
  return res.json({ token, user: toPublicUser(user) });
});

module.exports = router;
