import mongoose from "mongoose";

const StatsSchema = new mongoose.Schema({
  usersCount: { type: Number, default: 0 },
  specialistsCount: { type: Number, default: 0 },
});

export default mongoose.model("Stats", StatsSchema);
