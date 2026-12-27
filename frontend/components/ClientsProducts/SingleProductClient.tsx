"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Lang } from "@/helper/types/common";
import {
  MapPin,
  Truck,
  Phone,
  Send,
  MessageCircle,
  Info,
  Tag,
  ArrowLeft,
} from "lucide-react";
import { IProduct } from "@/helper/types/product";
import { Link } from "@/navigation";
import Breadcrumbs from "../Breadcrumbs/Breadcrumbs";

export interface IProductFull extends IProduct {
  user: {
    _id: string;
    email: string;
    phone: string;
    fullName: string;
    telegram?: string;
    whatsapp?: string;
  };
  location: {
    city: string;
    postalCode?: string;
    address?: string;
  };
  deliveryOptions: {
    pickup: boolean;
    shipping: boolean;
  };
}

export function SingleProductClient({
  initialProduct,
}: {
  initialProduct: IProductFull;
}) {
  const product = initialProduct;
  const locale = useLocale() as Lang;
  const t = useTranslations("products");

  const [mainImage, setMainImage] = useState(product.images[0]);

  // Safely resolve localized title and description
  const title = product.title[locale] || product.title["en"] || "No title";
  const description =
    product.description[locale] ||
    product.description["en"] ||
    "No description";

  // Strip non-digit characters for WhatsApp/Telegram/Call links
  const cleanPhone = product.user.phone.replace(/\D/g, "");

  return (
    <div className="container mx-auto px-4 py-10">
      <Breadcrumbs
        customLabels={{
          products: t("Our products"),
          [product._id]: product.title[locale] || product.title["en"],
        }}
      />
      <Link
        href="/products"
        className="flex items-center gap-2 text-nl-blue font-semibold hover:underline mb-8 transition-all w-fit"
      >
        <ArrowLeft size={20} />
        <span>{t("Back to the products")}</span>
      </Link>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* LEFT COLUMN: GALLERY */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative h-[500px] w-full rounded-[32px] overflow-hidden border bg-white shadow-sm">
            <Image
              src={mainImage}
              alt={title}
              fill
              priority
              className="object-contain p-4"
            />
            <div className="absolute top-4 left-4">
              <span
                className={`px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest shadow-sm ${
                  product.condition === "new"
                    ? "bg-green-500 text-white"
                    : "bg-orange-500 text-white"
                }`}
              >
                {product.condition === "new" ? t("new") : t("used")}
              </span>
            </div>
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {product.images.map((img, idx) => (
                <button
                  type="button"
                  title="good's photo"
                  key={idx}
                  onClick={() => setMainImage(img)}
                  className={`relative h-20 w-20 shrink-0 rounded-2xl overflow-hidden border-2 transition-all ${
                    mainImage === img
                      ? "border-blue-600 scale-95"
                      : "border-transparent opacity-60"
                  }`}
                >
                  <Image
                    src={img}
                    alt="preview"
                    fill
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: PRODUCT DETAILS */}
        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-blue-600 font-bold text-sm uppercase tracking-widest">
              <Tag size={16} />
            </div>
            <h1 className="text-4xl font-black text-gray-900 leading-tight">
              {title}
            </h1>
            <div className="text-4xl font-black text-blue-600">
              €{product.price.toLocaleString()}
            </div>
          </div>

          {/* Parameters: Location & Delivery */}
          <div className="grid grid-cols-1 gap-6 p-6 bg-gray-50 rounded-[32px] border border-gray-100">
            <div className="flex items-start gap-4">
              <MapPin className="text-blue-600 shrink-0" size={24} />
              <div>
                <p className="text-xs font-black text-gray-400 uppercase tracking-widest">
                  {t("location")}
                </p>
                <p className="font-bold text-gray-900">
                  {[product.location.city, product.location.address]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Truck className="text-blue-600 shrink-0" size={24} />
              <div>
                <p className="text-xs font-black text-gray-400 uppercase tracking-widest">
                  {t("delivery")}
                </p>
                <div className="flex gap-2 mt-1">
                  {product.deliveryOptions.pickup && (
                    <span className="bg-white px-3 py-1 rounded-lg text-xs font-bold border border-gray-200 uppercase">
                      {t("pickup")}
                    </span>
                  )}
                  {product.deliveryOptions.shipping && (
                    <span className="bg-white px-3 py-1 rounded-lg text-xs font-bold border border-gray-200 uppercase">
                      {t("shipping")}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 font-black uppercase text-sm tracking-widest text-gray-900">
              <Info size={18} className="text-blue-600" />
              {t("description")}
            </div>
            <p className="text-gray-600 leading-relaxed whitespace-pre-line text-lg">
              {description}
            </p>
          </div>

          {/* Seller Contacts */}
          <div className="pt-6 border-t border-gray-100 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-gray-900 rounded-2xl flex items-center justify-center text-white text-xl font-black shadow-xl">
                {product.user.fullName[0].toUpperCase()}
              </div>
              <div>
                <p className="text-xs font-black text-gray-400 uppercase tracking-widest">
                  {t("seller")}
                </p>
                <h4 className="text-xl font-black text-gray-900">
                  {product.user.fullName}
                </h4>
              </div>
            </div>

            <div className="grid gap-3">
              <a
                href={`tel:${cleanPhone}`}
                className="flex items-center justify-center gap-3 bg-blue-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest text-sm hover:bg-blue-700 transition shadow-lg shadow-blue-200"
              >
                <Phone size={18} /> {t("call")}
              </a>

              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`https://wa.me/${cleanPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 bg-[#25D366] text-white py-4 rounded-2xl font-bold hover:opacity-90 transition shadow-md"
                >
                  <MessageCircle size={20} /> WhatsApp
                </a>
                <a
                  href={`https://t.me/+${cleanPhone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 bg-[#229ED9] text-white py-4 rounded-2xl font-bold hover:opacity-90 transition shadow-md"
                >
                  <Send size={20} /> Telegram
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SingleProductClient;
