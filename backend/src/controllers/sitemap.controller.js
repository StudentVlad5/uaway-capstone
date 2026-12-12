import { News } from "../models/news.model.js";
import Product from "../models/product.model.js";
import Specialist from "../models/specialist.model.js";
import { ActiveEvents } from "../models/activeEvents.model.js";

export const getSitemapData = async (req, res) => {
  try {
    const [news, products, specialists, events] = await Promise.all([
      News.find({ isActive: true }).select("slug updatedAt").lean(),
      Product.find({ status: "active" }).select("_id updatedAt").lean(),
      Specialist.find({ isActive: true }).select("_id updatedAt").lean(),
      ActiveEvents.find({ status: "active" }).select("_id updatedAt").lean(),
    ]);

    res.status(200).json({
      news: news.map((n) => ({ id: n.slug, lastModified: n.updatedAt })),
      products: products.map((p) => ({ id: p._id, lastModified: p.updatedAt })),
      specialists: specialists.map((s) => ({
        id: s._id,
        lastModified: s.updatedAt,
      })),
      events: events.map((e) => ({ id: e._id, lastModified: e.updatedAt })),
    });
  } catch (error) {
    res.status(500).json({ message: "Error", error: error.message });
  }
};
