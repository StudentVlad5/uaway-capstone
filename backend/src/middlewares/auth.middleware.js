import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

const JWT_SECRET = process.env.SECRET_KEY;
if (!JWT_SECRET?.trim()) throw new Error("Missing SECRET_KEY");

export const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      code: "TOKEN_MISSING",
      message: "No token provided",
    });
  }

  const token = authHeader.split(" ")[1];

  // 1. Verify JWT separately from DB errors
  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    const isExpired = err?.name === "TokenExpiredError";
    return res.status(401).json({
      code: isExpired ? "TOKEN_EXPIRED" : "INVALID_TOKEN",
      message: isExpired ? "Token expired" : "Invalid token",
    });
  }

  if (typeof decoded.id !== "string" || !/^[a-f\d]{24}$/i.test(decoded.id)) {
    return res.status(401).json({
      code: "INVALID_TOKEN",
      message: "Invalid token payload",
    });
  }

  // 2. Fetch current user state from MongoDB
  try {
    const user = await User.findById(decoded.id)
      .select("role status tokenVersion")
      .lean();

    if (!user || user.status !== "active") {
      return res.status(401).json({
        code: "SESSION_INVALID",
        message: "Account is inactive or blocked",
      });
    }

    const dbVersion = user.tokenVersion ?? 0;
    const tokenVersion = decoded.tokenVersion ?? 0;
    if (dbVersion !== tokenVersion) {
      return res.status(401).json({
        code: "SESSION_INVALID",
        message: "Session has been invalidated. Please log in again.",
      });
    }

    req.user = {
      ...decoded,
      _id: decoded.id,
      role: user.role, // always fresh role from DB
      tokenVersion: dbVersion,
    };
    return next();
  } catch (err) {
    console.error("verifyToken DB error:", err);
    return res.status(503).json({
      code: "SERVICE_UNAVAILABLE",
      message: "Authentication service temporarily unavailable",
    });
  }
};

export const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        code: "FORBIDDEN",
        error: "Access denied",
      });
    }
    next();
  };
};
