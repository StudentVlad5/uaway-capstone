import cloudinary from "cloudinary";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import multer from "multer";
import dotenv from "dotenv";

dotenv.config();

cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
});

const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const imageFileFilter = (req, file, cb) => {
  if (ALLOWED_IMAGE_MIME.has(file.mimetype)) {
    return cb(null, true);
  }
  const err = new Error("Only JPG, PNG, and WEBP images are allowed");
  err.status = 400;
  cb(err, false);
};

const singleImageLimits = {
  fileSize: 5 * 1024 * 1024, // 5 MB
  files: 1,
};

const multiImageLimits = {
  fileSize: 5 * 1024 * 1024, // 5 MB
  files: 10,
};

export const uploadAvatar = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary.v2,
    params: {
      folder: "users/avatars",
      resource_type: "image",
      allowed_formats: ["jpg", "jpeg", "png", "webp"],
      public_id: (req) => req.user.id,
      transformation: [
        { width: 400, height: 400, crop: "fill", gravity: "auto" },
        { quality: "auto", fetch_format: "auto" },
      ],
    },
  }),
  fileFilter: imageFileFilter,
  limits: singleImageLimits,
});

export const uploadPortfolio = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary.v2,
    params: {
      folder: "specialists/portfolio",
      resource_type: "image",
      allowed_formats: ["jpg", "jpeg", "png", "webp"],
      transformation: [
        { width: 800, crop: "fit" },
        { quality: "auto", fetch_format: "auto" },
      ],
    },
  }),
  fileFilter: imageFileFilter,
  limits: multiImageLimits,
});

export const uploadGoods = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary.v2,
    params: {
      folder: "specialists/goods",
      resource_type: "image",
      allowed_formats: ["jpg", "jpeg", "png", "webp"],
      transformation: [
        { width: 400, crop: "fit" },
        { quality: "auto", fetch_format: "auto" },
      ],
    },
  }),
  fileFilter: imageFileFilter,
  limits: multiImageLimits,
});

export const uploadNews = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary.v2,
    params: {
      folder: "news",
      resource_type: "image",
      allowed_formats: ["jpg", "jpeg", "png", "webp"],
      transformation: [
        { width: 800, crop: "fit" },
        { quality: "auto", fetch_format: "auto" },
      ],
    },
  }),
  fileFilter: imageFileFilter,
  limits: multiImageLimits,
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary.v2,
  params: (req, file) => {
    if (file.fieldname === "imageUrl") {
      return {
        folder: "specialists/avatars",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        transformation: [
          { width: 400, height: 400, crop: "fill", gravity: "auto" },
          { quality: "auto", fetch_format: "auto" },
        ],
      };
    }

    if (file.fieldname === "portfolio") {
      return {
        folder: "specialists/portfolio",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        transformation: [
          { width: 800, crop: "fit" },
          { quality: "auto", fetch_format: "auto" },
        ],
      };
    }
  },
});

export const uploadSpecialistImages = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 11, // 1 avatar + up to 10 portfolio images
  },
}).fields([
  { name: "imageUrl", maxCount: 1 },
  { name: "portfolio", maxCount: 10 },
]);

export const uploadEvents = multer({
  storage: new CloudinaryStorage({
    cloudinary: cloudinary.v2,
    params: {
      folder: "events/",
      resource_type: "image",
      allowed_formats: ["jpg", "jpeg", "png", "webp"],
      transformation: [
        { width: 400, crop: "fit" },
        { quality: "auto", fetch_format: "auto" },
      ],
    },
  }),
  fileFilter: imageFileFilter,
  limits: multiImageLimits,
});

export const deleteFromCloudinary = async (url) => {
  if (!url) return;

  try {
    const uploadMarker = "/upload/";
    const uploadIndex = url.indexOf(uploadMarker);
    if (uploadIndex === -1) return;

    let pathAfterUpload = url.slice(uploadIndex + uploadMarker.length);
    pathAfterUpload = pathAfterUpload.split("?")[0];
    pathAfterUpload = pathAfterUpload.replace(/^v\d+\//, "");
    const publicId = pathAfterUpload.replace(/\.[^/.]+$/, "");

    if (!publicId) return;
    await cloudinary.v2.uploader.destroy(publicId);
  } catch (err) {
    console.error("Cloudinary delete error:", err.message);
  }
};
