const jwt = require("jsonwebtoken");
const env = require("../config/env");

function currentUser(req) {
  const token = req.cookies?.fw_admin;
  if (!token) return null;
  try {
    return jwt.verify(token, env.jwtSecret);
  } catch (error) {
    return null;
  }
}

function requireAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  req.user = user;
  next();
}

function requirePageAuth(req, res, next) {
  const user = currentUser(req);
  if (!user) {
    return res.redirect("/login.html");
  }
  req.user = user;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
}

function createToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn },
  );
}

module.exports = {
  currentUser,
  requireAuth,
  requirePageAuth,
  requireRole,
  createToken,
};
