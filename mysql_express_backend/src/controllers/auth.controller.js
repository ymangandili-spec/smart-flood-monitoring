const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const db = require("../config/db");
const env = require("../config/env");
const auth = require("../middleware/auth");

function legacySha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

async function login(req, res, next) {
  try {
    const { email, username, password } = req.body;
    const identifier = email || username;
    const [rows] = await db.execute(
      `SELECT id, name, email, password_hash, role
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [identifier],
    );
    const user = rows[0];
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const hasBcryptHash = user.password_hash.startsWith("$2");
    const passwordMatches = hasBcryptHash
      ? await bcrypt.compare(password, user.password_hash)
      : legacySha256(password) === user.password_hash;

    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (!hasBcryptHash) {
      const upgradedHash = await bcrypt.hash(password, 12);
      await db.execute("UPDATE users SET password_hash = ? WHERE id = ?", [
        upgradedHash,
        user.id,
      ]);
    }

    const publicUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    const token = auth.createToken(publicUser);
    res.cookie("fw_admin", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.cookieSecure,
      path: "/",
    });
    res.json({ ok: true, user: publicUser });
  } catch (error) {
    next(error);
  }
}

function session(req, res) {
  const user = auth.currentUser(req);
  res.json({ authenticated: Boolean(user), user });
}

function logout(req, res) {
  res.clearCookie("fw_admin", {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
  });
  res.json({ ok: true });
}

module.exports = { login, session, logout };
