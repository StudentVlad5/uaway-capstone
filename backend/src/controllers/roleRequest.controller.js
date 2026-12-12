import RoleRequest from "../models/roleRequest.model.js";
import User from "../models/user.model.js";

// 1. Створити запит (викликає користувач)
export const createRequest = async (req, res) => {
  try {
    const { requestedRole } = req.body;
    const userId = req.user.id;

    // Перевірка, чи немає вже активного запиту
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
export const getAllRequests = async (req, res) => {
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
export const updateRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminComment } = req.body;

    const roleRequest = await RoleRequest.findById(id);
    if (!roleRequest)
      return res.status(404).json({ message: "Запит не знайдено" });

    // Якщо статус змінюється на approved, оновлюємо роль користувача
    if (status === "approved") {
      await User.findByIdAndUpdate(roleRequest.userId, {
        role: roleRequest.requestedRole,
      });
    }

    roleRequest.status = status;
    roleRequest.adminComment = adminComment;
    await roleRequest.save();

    res.status(200).json({ message: `Запит ${status}`, roleRequest });
  } catch (error) {
    res.status(500).json({ message: "Помилка сервера", error: error.message });
  }
};

// 4. Видалити запит
export const deleteRequest = async (req, res) => {
  try {
    const { id } = req.params;
    await RoleRequest.findByIdAndDelete(id);
    res.status(200).json({ message: "Запит видалено" });
  } catch (error) {
    res.status(500).json({ message: "Помилка сервера", error: error.message });
  }
};
