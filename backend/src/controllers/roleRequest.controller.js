import { sendStatusEmail } from "../helper/email_notifications.js";
import RoleRequest from "../models/roleRequest.model.js";
import User from "../models/user.model.js";

// 1. Створити запит (викликає користувач)
export const createRequest = async (req, res) => {
  try {
    const { requestedRole } = req.body;
    const userId = req.user.id;

    // Отримуємо поточного користувача
    const user = await User.findById(userId);
    if (!user)
      return res.status(404).json({ message: "Користувача не знайдено" });

    // Визначаємо вагу ролей для порівняння
    const roleWeight = { user: 0, seller: 1, admin: 2 };

    // 1. Перевірка: чи не є запрошена роль такою ж або нижчою за поточну
    if (roleWeight[requestedRole] <= roleWeight[user.role]) {
      return res.status(400).json({
        message: `Ви не можете запросити роль ${requestedRole}, оскільки вже маєте роль ${user.role} або вищу.`,
      });
    }

    // 2. Перевірка на активний запит (залишається)
    const existingRequest = await RoleRequest.findOne({
      userId,
      status: "pending",
    });
    if (existingRequest) {
      return res
        .status(400)
        .json({ message: "У вас вже є активна заявка в черзі" });
    }

    const newRequest = await RoleRequest.create({ userId, requestedRole });
    res.status(201).json(newRequest);
  } catch (error) {
    res.status(500).json({ message: "Помилка сервера", error: error.message });
  }
};

// 2. Отримати всі запити (для адміна)
export const getRoleRequests = async (req, res) => {
  try {
    const requests = await RoleRequest.find()
      .populate("userId", "firstName lastName email role avatarUrl") // Отримуємо дані про користувача
      .sort({ createdAt: -1 });
    res.status(200).json(requests);
  } catch (error) {
    res.status(500).json({ message: "Помилка сервера", error: error.message });
  }
};

// 3. Редагувати статус (Approve / Reject)
export const updateRoleRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminComment } = req.body; // status: "approved" або "rejected"

    const roleRequest = await RoleRequest.findById(id);
    if (!roleRequest)
      return res.status(404).json({ message: "Запит не знайдено" });

    if (roleRequest.status !== "pending") {
      return res.status(400).json({ message: "Цей запит вже був оброблений" });
    }

    // Якщо адмін схвалив запит
    if (status === "approved") {
      // Оновлюємо роль у моделі User
      const updatedUser = await User.findByIdAndUpdate(
        roleRequest.userId,
        { role: roleRequest.requestedRole }, // Встановлюємо роль із запиту
        { new: true },
      );

      if (!updatedUser) {
        return res
          .status(404)
          .json({ message: "Користувача, що подав запит, не знайдено в базі" });
      }
      try {
        await sendStatusEmail(updatedUser.email, roleRequest.requestedRole);
      } catch (err) {
        console.error("Email error:", err);
      }
    }

    // Оновлюємо статус самого запиту
    roleRequest.status = status;
    roleRequest.adminComment = adminComment || "";
    await roleRequest.save();

    res.status(200).json({
      message: `Запит успішно ${
        status === "approved" ? "схвалено" : "відхилено"
      }`,
      roleRequest,
    });
  } catch (error) {
    res.status(500).json({ message: "Помилка сервера", error: error.message });
  }
};

// 4. Видалити запит
export const deleteRoleRequest = async (req, res) => {
  try {
    const { id } = req.params;
    await RoleRequest.findByIdAndDelete(id);
    res.status(200).json({ message: "Запит видалено" });
  } catch (error) {
    res.status(500).json({ message: "Помилка сервера", error: error.message });
  }
};
