import { deleteFromCloudinary } from "../middlewares/uploadMiddleware.js";
import User from "../models/user.model.js";

export async function getMyProfile(req, res) {
  // req.user.id додається вашим authMiddleware після перевірки JWT
  const user = await User.findById(req.user.id).select("-password"); // Знову '-password'
  if (!user) {
    return res.status(404).json({ message: "Користувача не знайдено" });
  }
  res.status(200).json(user);
}

export async function updateMyProfile(req, res) {
  // Деструктуруємо всі можливі поля з req.body
  const { firstName, lastName, city, phone, contacts, locale, role, status } =
    req.body;

  const fieldsToUpdate = {};

  if (firstName !== undefined) fieldsToUpdate.firstName = firstName;
  if (lastName !== undefined) fieldsToUpdate.lastName = lastName;
  if (city !== undefined) fieldsToUpdate.city = city;
  if (phone !== undefined) fieldsToUpdate.phone = phone;
  if (locale !== undefined) fieldsToUpdate.locale = locale;
  if (role !== undefined) fieldsToUpdate.role = role;
  if (status !== undefined) fieldsToUpdate.status = status;
  if (
    typeof contacts === "object" &&
    contacts !== null &&
    !Array.isArray(contacts)
  ) {
    for (const key in contacts) {
      if (Object.prototype.hasOwnProperty.call(contacts, key)) {
        fieldsToUpdate[`contacts.${key}`] = contacts[key];
      }
    }
  }

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: fieldsToUpdate },
    { new: true, runValidators: true },
  ).select("-password");

  res.status(200).json(user);
}

// Контролер для POST /api/profile/avatar
export async function uplAvatar(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Файл не надано." });
    }

    const avatarUrl = req.file.path;
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { avatarUrl: avatarUrl },
      { new: true },
    ).select("-password");

    res.status(200).json({
      message: "Аватар оновлено",
      avatarUrl: updatedUser.avatarUrl,
    });
  } catch (error) {
    console.error("Error uploading avatar:", error);
    res
      .status(500)
      .json({ message: "Помилка сервера під час завантаження аватара." });
  }
}

export const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = "", role = "" } = req.query;

    const query = {
      $and: [
        search
          ? {
              $or: [
                { firstName: new RegExp(search, "i") },
                { lastName: new RegExp(search, "i") },
                { email: new RegExp(search, "i") },
              ],
            }
          : {},
        role ? { role } : {},
      ],
    };

    const users = await User.find(query)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .exec();

    const count = await User.countDocuments(query);

    res.json({
      users,
      totalPages: Math.ceil(count / limit),
      currentPage: page,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateAnyUser = async (req, res) => {
  try {
    const updatedUser = await User.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteAnyUser = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Знаходимо користувача, щоб отримати avatarUrl перед видаленням
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ message: "Користувача не знайдено" });
    }

    // 2. Якщо у користувача є avatarUrl, видаляємо файл із Cloudinary
    if (user.avatarUrl) {
      await deleteFromCloudinary(user.avatarUrl);
    }

    // 3. Видаляємо користувача з бази даних
    await User.findByIdAndDelete(id);

    res.json({ message: "Користувача та його зображення успішно видалено" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const toggleFavorite = async (req, res) => {
  try {
    const { specialistId } = req.body;
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const index = user.favorites.indexOf(specialistId);

    if (index === -1) {
      user.favorites.push(specialistId);
      await user.save();
      return res
        .status(200)
        .json({ message: "Added to favorites", favorites: user.favorites });
    } else {
      user.favorites.splice(index, 1);
      await user.save();
      return res
        .status(200)
        .json({ message: "Removed from favorites", favorites: user.favorites });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getFavorites = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).populate("favorites");
    res.status(200).json(user.favorites);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getFavoriteIds = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("favorites");
    res.status(200).json(user.favorites);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
