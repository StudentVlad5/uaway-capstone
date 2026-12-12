import mongoose from "mongoose";
const { Schema, model } = mongoose;

const translatableStringSchema = {
  uk: { type: String, required: [true, "Ukrainian translation is required"] },
  nl: { type: String, required: [true, "Dutch translation is required"] },
  de: { type: String, required: [true, "German translation is required"] },
  en: { type: String, required: [true, "English translation is required"] },
  pl: { type: String, required: [true, "Polish translation is required"] },
};

const productCategoriesSchema = new Schema(
  {
    title: translatableStringSchema,
  },
  { timestamps: true, versionKey: false },
);

export const ProductCategories = model(
  "ProductCategory",
  productCategoriesSchema,
);
