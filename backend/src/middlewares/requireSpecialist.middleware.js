import Specialist from "../models/specialist.model.js";

export const requireSpecialist = async (req, res, next) => {
  try {
    if (req.user.role === "admin") {
      return next();
    }

    if (req.user.role !== "seller") {
      return res.status(403).json({
        message: "Access allowed only for sellers/specialists",
      });
    }

    const specialists = await Specialist.find({ author: req.user._id })
      .select("_id specialistCode name")
      .lean();

    if (!specialists.length) {
      return res.status(403).json({
        message: "Please create a specialist profile first",
        code: "SPECIALIST_PROFILE_REQUIRED",
      });
    }

    req.specialists = specialists;
    req.specialistIds = specialists.map((s) => s._id);
    return next();
  } catch (err) {
    return next(err);
  }
};
