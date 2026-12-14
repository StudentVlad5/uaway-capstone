import Product from "../models/product.model.js";

// export const createProduct = async (req, res) => {
//   try {
//     const { user } = req;
//     const { data } = req.body;

//     if (!data) {
//       return res.status(400).json({ error: "Missing 'data' field in body" });
//     } else {
//       const parsedData = JSON.parse(data);

//       const {
//         title,
//         description,
//         price,
//         category,
//         tags,
//         location,
//         deliveryOptions,
//         condition,
//       } = parsedData;

//       if (!title || !description || !location || !price || !category) {
//         return res.status(400).json({
//           error:
//             "Missing required fields (title, description, price, category or location)",
//         });
//       }
//       const images = req.files ? req.files.map((f) => f.path) : [];

//       const productData = {
//         user: user.id,
//         price,
//         category,
//         condition,
//         images,
//         title: { uk: title.uk, nl: title.nl, de: title.de, en: title.en },
//         description: {
//           uk: description.uk,
//           nl: description.nl,
//           de: description.de,
//           en: description.en,
//         },
//         location: {
//           address: location.address,
//           lat: location.lat,
//           lng: location.lng,
//         },
//         tags: Array.isArray(tags) ? tags.join(",") : "",
//         deliveryOptions: deliveryOptions || { pickup: false, shipping: true },
//       };
//       const product = await Product.create(productData);

//       res.status(201).json(product);
//     }
//   } catch (err) {
//     console.error("Create product error:", err);
//     if (err instanceof SyntaxError) {
//       return res
//         .status(400)
//         .json({ error: "Invalid JSON format in form data" });
//     }

//     return res.status(500).json({ error: "Cannot create product" });
//   }
// };

export const createProduct = async (req, res) => {
  try {
    const { user } = req;
    // Отримуємо поля напряму з req.body, бо ми їх так надсилаємо через FormData
    const {
      title,
      description,
      location,
      price,
      category,
      tags,
      deliveryOptions,
      condition,
    } = req.body;

    // Парсимо JSON-рядки, оскільки FormData передає все як рядки
    const parsedTitle = typeof title === "string" ? JSON.parse(title) : title;
    const parsedDesc =
      typeof description === "string" ? JSON.parse(description) : description;
    const parsedLoc =
      typeof location === "string" ? JSON.parse(location) : location;

    if (!parsedTitle || !parsedDesc || !parsedLoc || !price || !category) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const images = req.files ? req.files.map((f) => f.path) : [];

    const productData = {
      user: user.id,
      price: Number(price), // Важливо перетворити на число
      category,
      condition,
      images,
      title: parsedTitle,
      description: parsedDesc,
      location: parsedLoc,
      tags: Array.isArray(tags) ? tags.join(",") : tags || "",
    };

    const product = await Product.create(productData);
    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
};

// export const getProducts = async (req, res) => {
//   try {
//     const {
//       search,
//       address,
//       category,
//       status,
//       tag,
//       page = 1,
//       limit = 10,
//     } = req.query;

//     const filter = {};

//     if (search) filter.$text = { $search: search };
//     if (address) filter["location.address"] = address;
//     if (category) filter.category = category;
//     if (status) filter.status = status;
//     if (tag) filter.tags = { $regex: tag, $options: "i" };

//     const skip = (page - 1) * limit;

//     const [docs, total] = await Promise.all([
//       Product.find(filter)
//         .skip(skip)
//         .limit(Number(limit))
//         .sort({ createdAt: -1 })
//         .lean(), // .lean() повертає JS об'єкти, а не Mongoose документи
//       Product.countDocuments(filter),
//     ]);

//     const items = docs.map((item) => ({
//       ...item,
//       tags: item.tags ? item.tags.split(",") : [],
//     }));

//     res.json({
//       page: Number(page),
//       pages: Math.ceil(total / limit),
//       total,
//       items,
//     });
//   } catch (err) {
//     res.status(500).json({ error: "Cannot get products" });
//   }
// };

export const getProducts = async (req, res) => {
  try {
    const {
      search,
      address,
      category,
      status,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};

    // 1. Full-text search (only when search is non-empty)
    if (search && search !== "undefined" && search.trim() !== "") {
      filter.$text = { $search: search.trim() };
    }

    // 2. Address search via case-insensitive regex
    if (address && address !== "undefined" && address.trim() !== "") {
      filter["location.address"] = { $regex: address.trim(), $options: "i" };
    }

    // 3. Category filter
    if (category && category !== "undefined" && category.trim() !== "") {
      filter.category = category.trim();
    }

    // 4. Status filter
    if (status && status !== "undefined" && status.trim() !== "") {
      filter.status = status.trim();
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(1000, Math.max(1, Number(limit) || 10));
    const skip = (safePage - 1) * safeLimit;

    const [docs, total] = await Promise.all([
      Product.find(filter)
        .skip(skip)
        .limit(safeLimit)
        .sort({ createdAt: -1 })
        .lean(),
      Product.countDocuments(filter),
    ]);

    const items = docs.map((item) => ({
      ...item,
      tags: Array.isArray(item.tags)
        ? item.tags
        : item.tags
          ? String(item.tags).split(",")
          : [],
    }));

    res.json({
      page: safePage,
      pages: Math.ceil(total / safeLimit),
      total,
      items,
    });
  } catch (err) {
    res.status(500).json({ error: "Cannot get products" });
  }
};

export const getProductById = async (req, res) => {
  try {
    const item = await Product.findById(req.params.id).lean();

    if (!item) return res.status(404).json({ error: "Not found" });
    item.tags = item.tags ? item.tags.split(",") : [];
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: "Cannot load product" });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;
    let updates = {};

    // 1. Обробка текстових полів (парсимо JSON-рядки, які прийшли з FormData)
    // Перевіряємо кожне поле, чи воно є рядком-об'єктом
    const jsonFields = ["title", "description", "location", "deliveryOptions"];

    Object.keys(body).forEach((key) => {
      if (jsonFields.includes(key) && typeof body[key] === "string") {
        try {
          updates[key] = JSON.parse(body[key]);
        } catch (e) {
          updates[key] = body[key]; // якщо не JSON, беремо як є
        }
      } else {
        updates[key] = body[key];
      }
    });

    // 2. Спеціальна обробка для тегів (якщо вони є)
    if (updates.tags) {
      updates.tags = Array.isArray(updates.tags)
        ? updates.tags.join(",")
        : updates.tags;
    }

    // 3. Обробка нових фотографій
    if (req.files && req.files.length > 0) {
      updates.images = req.files.map((f) => f.path);
    }

    // 4. Оновлення в базі (додаємо фільтр за юзером для безпеки)
    const query =
      req.user.role === "admin" ? { _id: id } : { _id: id, user: req.user.id };

    const updated = await Product.findOneAndUpdate(query, updates, {
      new: true,
      runValidators: true,
    }).lean();

    if (!updated) {
      return res
        .status(404)
        .json({ error: "Product not found or access denied" });
    }

    // Повертаємо теги як масив для фронтенду
    if (updated.tags) {
      updated.tags = updated.tags.split(",");
    }

    res.json(updated);
  } catch (err) {
    console.error("Update product error:", err);
    res.status(500).json({ error: "Cannot update product" });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Cannot delete product" });
  }
};

export const getProductsStats = async (req, res) => {
  try {
    const match = {};

    // Admin бачить всі
    // Seller — тільки свої
    if (req.user.role === "seller") {
      match.user = req.user._id;
    }

    const stats = await Product.aggregate([
      { $match: match },
      {
        $facet: {
          total: [{ $count: "count" }],
          active: [{ $match: { status: "active" } }, { $count: "count" }],
          inactive: [{ $match: { status: "inactive" } }, { $count: "count" }],
          topTags: [
            {
              $addFields: {
                // 1. Перетворюємо "tag1,tag2" на ["tag1", "tag2"]
                // $ifNull: обробляє випадки, коли tags - null
                tagsArray: {
                  $split: [{ $ifNull: ["$tags", ""] }, ","],
                },
              },
            },
            // 2. $unwind тепер працює з новим полем tagsArray
            { $unwind: "$tagsArray" },
            // 3. Перейменовуємо tagsArray назад на 'tags' для $group
            { $project: { tags: "$tagsArray" } },
            // 4. Фільтруємо порожні теги, які могли з'явитися
            { $match: { tags: { $ne: "" } } },
            // 5. Решта пайплайну працює як і раніше
            { $group: { _id: "$tags", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 },
          ],
        },
      },
    ]);

    res.json(stats[0]);
  } catch (err) {
    res.status(500).json({ error: "Cannot get stats" });
  }
};
