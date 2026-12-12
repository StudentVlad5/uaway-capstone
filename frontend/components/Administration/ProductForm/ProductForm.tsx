"use client";

import { useState, ChangeEvent, useEffect } from "react";
import { Textarea } from "@/components/UI/Textarea/textarea";
import { defaultFormState, IProduct, ITranslatableString } from "../types";
import Cookies from "js-cookie";
import { SaveDataProduct } from "@/helper/api/viewProductData";
import { Input } from "@/components/UI/Input/Input";
import { Button } from "@/components/UI/Button/Button";
import { LocationInput } from "@/components/UI/LocationAutocomplete/LocationInput";
import { ICategory } from "@/helper/types/category";
import { useLocale } from "next-intl";
import { Lang } from "@/helper/types/common";

export function ProductForm({
  product,
  onClose,
  categories, // Передаємо список категорій з батьківського компонента
}: {
  product: IProduct | null;
  onClose: () => void;
  categories: ICategory[];
}) {
  const locale = useLocale() as Lang;
  const [form, setForm] = useState<IProduct>(
    product ? product : defaultFormState,
  );

  // Стан для відображення назви категорії в інпуті (замість ID)
  const [categoryInput, setCategoryInput] = useState("");
  const [newImages, setNewImages] = useState<File[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLocationSelected, setIsLocationSelected] = useState(
    !!product?.location?.lat,
  );

  // Встановлюємо початкове значення текстового поля категорії при редагуванні
  useEffect(() => {
    if (product?.category && categories.length > 0) {
      const found = categories.find((c) => c._id === product.category);
      if (found) setCategoryInput(found.title[locale] || found.title.uk);
    }
  }, [product, categories, locale]);

  const handleChange = (
    lang: keyof ITranslatableString,
    field: "title" | "description",
    value: string,
  ) => {
    setForm((prev) => ({
      ...prev,
      [field]: { ...prev[field], [lang]: value },
    }));
  };

  const handleSimpleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleUploadImages = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files).slice(0, 3);
      setNewImages(files);
    }
  };

  const handleSave = async () => {
    const token = Cookies.get("accessToken");
    if (!token) return;

    try {
      setIsLoading(true);
      const formData = new FormData();

      // Відправляємо складні об'єкти як JSON (title, description, location)
      formData.append("title", JSON.stringify(form.title));
      formData.append("description", JSON.stringify(form.description));
      formData.append("location", JSON.stringify(form.location));

      // Прості поля
      formData.append("category", form.category);
      formData.append("price", String(form.price));
      formData.append("condition", form.condition);

      // Зображення
      newImages.forEach((img) => formData.append("images", img));

      await SaveDataProduct(token, product, formData);
      onClose();
    } catch (error) {
      console.error("Failed to save product:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-h-[80vh] overflow-y-auto p-1">
      {/* Мультимовні заголовки */}
      <section className="space-y-4">
        <h3 className="font-bold text-lg border-b pb-1">Назва товару</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(["uk", "en", "nl", "de", "pl"] as const).map((lang) => (
            <Input
              key={lang}
              id={`title-${lang}`}
              label={`Назва (${lang.toUpperCase()})`}
              placeholder="Введіть назву..."
              value={form.title[lang]}
              onChange={(e) => handleChange(lang, "title", e.target.value)}
            />
          ))}
        </div>
      </section>

      {/* Мультимовні описи */}
      <section className="space-y-4">
        <h3 className="font-bold text-lg border-b pb-1">Опис товару</h3>
        <div className="grid grid-cols-1 gap-4">
          {(["uk", "en", "nl", "de"] as const).map((lang) => (
            <div key={lang}>
              <label className="text-sm font-medium mb-1 block">
                Опис ({lang.toUpperCase()})
              </label>
              <Textarea
                id={`desc-${lang}`}
                placeholder="Детально про товар..."
                value={form.description[lang]}
                onChange={(e) =>
                  handleChange(lang, "description", e.target.value)
                }
                className="min-h-[100px]"
              />
            </div>
          ))}
        </div>
      </section>

      <hr />

      {/* Основні характеристики */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Категорія з вибором через Datalist */}
        <div className="relative">
          <Input
            id="category-input"
            label="Категорія"
            list="product-category-list"
            placeholder="Почніть писати назву..."
            value={categoryInput}
            onChange={(e) => {
              const val = e.target.value;
              setCategoryInput(val);
              const selected = categories.find(
                (c) => c.title[locale] === val || c.title.uk === val,
              );
              if (selected) {
                setForm((prev) => ({ ...prev, category: selected._id! }));
              }
            }}
          />
          <datalist id="product-category-list">
            {categories.map((c) => (
              <option key={c._id} value={c.title[locale] || c.title.uk} />
            ))}
          </datalist>
        </div>

        <Input
          id="price"
          name="price"
          label="Ціна (€)"
          type="number"
          value={form.price}
          onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
        />

        <div>
          <label htmlFor="condition" className="block text-sm font-medium mb-1">
            Стан товару
          </label>
          <select
            id="condition"
            name="condition"
            className="border p-2 rounded-xl w-full h-[45px] bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            value={form.condition}
            onChange={handleSimpleChange}
          >
            <option value="new">Новий</option>
            <option value="used">Вживаний</option>
          </select>
        </div>

        {/* Локація */}
        <div className="col-span-1 md:col-span-2">
          <LocationInput
            label="Місто та адреса"
            value={form.location}
            onChange={(loc) => {
              setForm((prev) => ({ ...prev, location: loc }));
              setIsLocationSelected(!!loc.lat);
            }}
          />
        </div>
      </div>

      {/* Завантаження фото */}
      <div className="bg-gray-50 p-4 rounded-xl border border-dashed border-gray-300">
        <label className="block text-sm font-bold mb-2">
          Фотографії (макс. 3)
        </label>
        <input
          title="Add images"
          type="file"
          multiple
          accept="image/*"
          onChange={handleUploadImages}
          className="text-sm block w-full file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
        />
        {newImages.length > 0 && (
          <p className="mt-2 text-xs text-green-600 font-medium">
            Обрано файлів: {newImages.length}
          </p>
        )}
      </div>

      <Button
        onClick={handleSave}
        className="w-full py-6 text-lg"
        disabled={isLoading || !isLocationSelected || !form.category}
      >
        {isLoading ? "Збереження..." : "Зберегти товар"}
      </Button>
    </div>
  );
}
