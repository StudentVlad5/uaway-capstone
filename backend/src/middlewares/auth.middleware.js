import jwt from "jsonwebtoken";
import User from "../models/user.model.js";

const JWT_SECRET = process.env.SECRET_KEY;
if (!JWT_SECRET?.trim()) throw new Error("Missing SECRET_KEY");

export const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token provided" });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (typeof decoded.id !== "string" || !/^[a-f\d]{24}$/i.test(decoded.id)) {
      return res.sendStatus(403);
    }

    const user = await User.findById(decoded.id)
      .select("role status tokenVersion")
      .lean();

    if (!user || user.status !== "active") {
      return res.status(401).json({
        code: "SESSION_INVALID",
        message: "Account is inactive or blocked",
      });
    }

    // Порівнюємо tokenVersion лише якщо він є в обох місцях (сумісність зі старими юзерами без поля -> 0)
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
      role: user.role, // завжди актуальна роль із БД
      tokenVersion: dbVersion,
    };
    next();
  } catch (err) {
    res.status(403).json({ message: "Invalid token" });
  }
};

export const requireRole = (roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Access denied" });
    }
    next();
  };
};
