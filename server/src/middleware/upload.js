import path from "node:path";
import multer from "multer";
import { AppError } from "../utils/AppError.js";

export const UPLOAD_PROFILES = {
  document: {
    maxBytes: 10 * 1024 * 1024, // 10 MB
    allowedMimeTypes: new Set([
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/plain",
      "image/jpeg",
      "image/png",
      "image/webp",
    ]),
    allowedExtensions: new Set([
      ".pdf",
      ".doc",
      ".docx",
      ".ppt",
      ".pptx",
      ".txt",
      ".jpg",
      ".jpeg",
      ".png",
      ".webp",
    ]),
  },
  image: {
    maxBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: new Set(["image/jpeg", "image/png", "image/webp"]),
    allowedExtensions: new Set([".jpg", ".jpeg", ".png", ".webp"]),
  },
};

/**
 * Sanitizes an original filename so unsafe path characters are stripped.
 */
export function sanitizeFilename(originalName = "file") {
  const base = path.basename(originalName).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base || "upload";
}

/**
 * Creates a Multer upload middleware configured with strict MIME type,
 * extension, and file-size validation using memory storage (ready for S3/Cloudinary).
 *
 * @param {'document'|'image'} [profileName='document']
 */
export function createUploadMiddleware(profileName = "document") {
  const profile = UPLOAD_PROFILES[profileName] || UPLOAD_PROFILES.document;

  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: profile.maxBytes,
      files: 5,
    },
    fileFilter(_req, file, cb) {
      const ext = path.extname(file.originalname || "").toLowerCase();
      const mimeOk = profile.allowedMimeTypes.has(file.mimetype);
      const extOk = profile.allowedExtensions.has(ext);

      if (!mimeOk || !extOk) {
        return cb(
          new AppError(
            400,
            `Unsupported file type (${file.mimetype || ext || "unknown"}). Allowed extensions: ${Array.from(
              profile.allowedExtensions
            ).join(", ")}`
          )
        );
      }

      file.safeOriginalName = sanitizeFilename(file.originalname);
      return cb(null, true);
    },
  });
}

export const uploadDocument = createUploadMiddleware("document");
export const uploadImage = createUploadMiddleware("image");
