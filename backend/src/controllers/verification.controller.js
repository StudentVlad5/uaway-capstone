import User from "../models/user.model.js";

export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.body;

    const user = await User.findOne({
      verificationTokenEmail: token,
      verificationTokenEmailExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res
        .status(400)
        .json({ message: "The token is invalid or expired" });
    }

    user.emailVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;
    await user.save();

    res.status(200).json({ message: "Mail has been successfully verified!" });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Error verifying email", error: err.message });
  }
};
