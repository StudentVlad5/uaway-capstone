import { ServiceCategories } from "../models/servicesCategories.model.js";

export const addServiceCategory = async (req, res) => {
  try {
    const newCategory = await ServiceCategories.create(req.body);

    res.status(201).json(newCategory);
  } catch (error) {
    if (error.name === "ValidationError")
      return res.status(400).json({ details: error.message });
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

export const getAllServiceCategories = async (req, res) => {
  try {
    const result = await ServiceCategories.find().sort({ "title.uk": 1 });
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "Error fetching categories" });
  }
};

export const updateServiceCategoryById = async (req, res) => {
  try {
    const { id } = req.params;

    const updatedCategory = await ServiceCategories.findByIdAndUpdate(
      id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!updatedCategory)
      return res.status(404).json({ message: "Category not found" });
    res.json(updatedCategory);
  } catch (error) {
    res.status(500).json({ message: "Error updating category" });
  }
};

export const deleteServeceCategoryById = async (req, res) => {
  try {
    const result = await ServiceCategories.findByIdAndDelete(req.params.id);
    if (!result) return res.status(404).json({ message: "Not found" });
    res.json({ message: "Deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting category" });
  }
};

export const getServiceCategoriesById = async (req, res) => {
  try {
    const result = await ServiceCategories.findById(req.params.id);
    if (!result) return res.status(404).json({ message: "Not found" });
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "Error fetching category" });
  }
};
