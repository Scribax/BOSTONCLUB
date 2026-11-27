import { Request, Response } from "express";
import multer from "multer";
import path from "path";
import os from "os";
import fs from "fs";
import { uploadToR2 } from "../services/storage.service";

// Multer disk storage to avoid buffering large videos in Node RAM
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, os.tmpdir()),
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const safeExt = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, "");
    cb(null, `upload-${uniqueSuffix}${safeExt}`);
  },
});

export const uploadMedia = multer({
  storage,
  limits: { fileSize: 150 * 1024 * 1024 }, // 150MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["video/mp4", "video/quicktime", "image/jpeg", "image/png", "image/webp", "image/gif"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("File type not supported (Only MP4, JPG, PNG, WEBP, GIF allowed)"));
    }
  },
});

export const handleMediaUpload = async (req: Request, res: Response): Promise<void> => {
  const tempPath = req.file?.path;
  try {
    if (!req.file || !tempPath) {
      res.status(400).json({ message: "No file provided" });
      return;
    }

    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const safeExt = path.extname(req.file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, "");
    const filename = "banner-" + uniqueSuffix + safeExt;

    // Stream file from temp disk to R2
    const fileUrl = await uploadToR2(
      fs.createReadStream(tempPath),
      filename,
      req.file.mimetype,
      "banners",
      req.file.size
    );
    
    res.json({ 
      message: "Media uploaded successfully", 
      url: fileUrl 
    });
  } catch (error) {
    console.error("Error uploading media:", error);
    res.status(500).json({ message: "Upload failed" });
  } finally {
    if (tempPath) {
      fs.promises.unlink(tempPath).catch(() => {});
    }
  }
};
