import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import User from "../models/user.model.js";
import { sendRegistrationEmail } from "../helper/email_notifications.js";

const JWT_SECRET = process.env.SECRET_KEY;
if (!JWT_SECRET || !JWT_SECRET.trim()) {
  throw new Error("Missing required environment variable: SECRET_KEY");
}

// User registration
export const register = async (req, res) => {
  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const { password, phone } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        code: "EMAIL_AND_PASSWORD_REQUIRED",
        message: "Email and password are required",
      });
    }

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({
        code: "EMAIL_ALREADY_REGISTERED",
        message: "Email already registered",
      });
    }

    const hashed = await bcrypt.hash(password, 10);

    const token = crypto.randomBytes(32).toString("hex");
    const tokenExpires = Date.now() + 24 * 60 * 60 * 1000; // Valid for 24 hours

    const user = await User.create({
      email,
      password: hashed,
      phone,
      emailVerified: false,
      verificationTokenEmail: token,
      verificationTokenEmailExpires: tokenExpires,
      phoneVerified: false,
      role: "user",
    });

    const verifyUrl = `https://uaway.eu/verify-email?token=${token}`;
    await sendRegistrationEmail(email, verifyUrl);

    res.status(201).json({
      code: "USER_CREATED",
      message: "User created",
      user: { email: user.email },
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({
      code: "REGISTRATION_ERROR",
      message: "Registration error",
    });
  }
};

// User login
export const login = async (req, res) => {
  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const { password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        code: "EMAIL_AND_PASSWORD_REQUIRED",
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
      });
    }

    // Major #4: block inactive/blocked users before issuing a JWT
    if (user.status !== "active") {
      return res.status(403).json({
        code: "ACCOUNT_INACTIVE",
        message: "Account is inactive or blocked",
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role,
        tokenVersion: user.tokenVersion ?? 0,
      },
      JWT_SECRET,
      {
        expiresIn: "1d",
      },
    );

    user.password = undefined;
    res.status(200).json({
      token,
      user: {
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      code: "LOGIN_ERROR",
      message: "Server error during login",
    });
  }
};

// User logout (Major #3: revoke active tokens via tokenVersion)
export async function logout(req, res) {
  try {
    const userId = req.user?._id || req.user?.id;

    if (userId) {
      await User.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } });
    } else {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.split(" ")[1];
        try {
          const decoded = jwt.verify(token, JWT_SECRET);
          if (
            typeof decoded.id === "string" &&
            /^[a-f\d]{24}$/i.test(decoded.id)
          ) {
            await User.findByIdAndUpdate(decoded.id, {
              $inc: { tokenVersion: 1 },
            });
          }
        } catch {
          // Expired or invalid token - still respond 200 to complete client logout
        }
      }
    }

    return res.status(200).json({
      code: "LOGOUT_SUCCESS",
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({
      code: "LOGOUT_ERROR",
      message: "Server error during logout",
    });
  }
}
