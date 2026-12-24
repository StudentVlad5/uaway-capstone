import User from "../models/user.model.js";

export const verifyEmail = async (req, res) => {
  try {
    const token =
      typeof req.body?.token === "string" ? req.body.token.trim() : "";

    if (!token) {
      return res.status(400).json({
        code: "VERIFICATION_TOKEN_REQUIRED",
        message: "Verification token is required",
      });
    }

    const user = await User.findOne({
      verificationTokenEmail: token,
      verificationTokenEmailExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        code: "INVALID_OR_EXPIRED_TOKEN",
        message: "The token is invalid or expired",
      });
    }

    // Clear the exact verification fields defined in user.model.js
    user.emailVerified = true;
    user.verificationTokenEmail = undefined;
    user.verificationTokenEmailExpires = undefined;
    await user.save();

    res.status(200).json({
      code: "EMAIL_VERIFIED",
      message: "Email has been successfully verified!",
    });
  } catch (err) {
    console.error("Error verifying email:", err);
    res.status(500).json({
      code: "EMAIL_VERIFY_ERROR",
      message: "Error verifying email",
    });
  }
};
