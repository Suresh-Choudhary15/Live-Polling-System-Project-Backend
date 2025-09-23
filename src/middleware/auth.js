// Simple auth middleware for teacher role
// In a production app, you would use proper JWT tokens and authentication

const teacherAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const teacherKey = process.env.TEACHER_KEY || "teacher_secret_key";

  if (!authHeader || authHeader !== `Bearer ${teacherKey}`) {
    return res
      .status(401)
      .json({ error: "Unauthorized: Teacher access required" });
  }

  next();
};

const studentAuth = (req, res, next) => {
  // For students, we just check if they have a valid socket ID
  // In a real app, you might want more sophisticated validation
  const { socketId } = req.headers;

  if (!socketId) {
    return res.status(401).json({ error: "Unauthorized: Socket ID required" });
  }

  req.socketId = socketId;
  next();
};

// Rate limiting middleware
const rateLimiter = (windowMs = 15 * 60 * 1000, max = 100) => {
  const requests = new Map();

  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowStart = now - windowMs;

    // Clean old entries
    for (const [key, timestamp] of requests.entries()) {
      if (timestamp < windowStart) {
        requests.delete(key);
      }
    }

    // Count current requests
    const userRequests = Array.from(requests.entries()).filter(([key]) =>
      key.startsWith(ip)
    ).length;

    if (userRequests >= max) {
      return res.status(429).json({
        error: "Too many requests, please try again later",
      });
    }

    requests.set(`${ip}_${now}`, now);
    next();
  };
};

module.exports = {
  teacherAuth,
  studentAuth,
  rateLimiter,
};
