import jwt from "jsonwebtoken";
const JWT_SECRET = process.env.SECRET_KEY;
if (!JWT_SECRET?.trim()) throw new Error("Missing SECRET_KEY");

export const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer "))
    return res.status(401).json({ message: "No token provided" });

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (typeof decoded.id !== "string" || !/^[a-f\d]{24}$/i.test(decoded.id)) return res.sendStatus(403);
    req.user = { ...decoded, _id: decoded.id };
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
