import Stats from "../models/stats.model.js";

export const getStats = async (req, res) => {
  try {
    let stats = await Stats.findOne();
    if (!stats) {
      stats = await Stats.create({ usersCount: 0, specialistsCount: 0 });
    }
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const incrementUsers = async (req, res) => {
  try {
    const stats = await Stats.findOneAndUpdate(
      {},
      { $inc: { usersCount: 1 } },
      { new: true, upsert: true },
    );
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const incrementSpecialists = async (req, res) => {
  try {
    const stats = await Stats.findOneAndUpdate(
      {},
      { $inc: { specialistsCount: 1 } },
      { new: true, upsert: true },
    );
    res.status(200).json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
