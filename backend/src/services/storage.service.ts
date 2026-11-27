import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import fs from "fs";
import path from "path";
import type { Readable } from "stream";
import { pipeline } from "stream/promises";

const accountId = process.env.R2_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucketName = process.env.R2_BUCKET_NAME;
export const publicUrl = process.env.R2_PUBLIC_URL?.replace(/\/$/, "");
const uploadsRoot = path.resolve(__dirname, "../../uploads");

const s3Client = new S3Client({
  region: "auto",
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: accessKeyId || "",
    secretAccessKey: secretAccessKey || "",
  },
});

const sanitizeRelativeFolder = (folder: string): string => {
  return folder
    .split(/[\\/]+/)
    .map((segment) => segment.replace(/[^a-zA-Z0-9_-]/g, ""))
    .filter(Boolean)
    .join("/");
};

export const uploadToR2 = async (
  body: Buffer | Readable,
  filename: string,
  mimetype: string,
  folder: string = "",
  contentLength?: number
): Promise<string> => {
  const safeFolder = sanitizeRelativeFolder(folder);
  const safeFilename = path.basename(filename);
  const fileKey = safeFolder ? `${safeFolder}/${safeFilename}` : safeFilename;

  if (!bucketName || !accountId) {
    if (process.env.ALLOW_LOCAL_STORAGE_FALLBACK !== "true") {
      throw new Error("R2 credentials are not fully configured in environment variables.");
    }

    const targetDir = safeFolder ? path.join(uploadsRoot, safeFolder) : uploadsRoot;
    await fs.promises.mkdir(targetDir, { recursive: true });
    const destPath = path.join(targetDir, safeFilename);
    if (!destPath.startsWith(uploadsRoot + path.sep)) {
      throw new Error("Invalid local storage path");
    }

    if (Buffer.isBuffer(body)) {
      await fs.promises.writeFile(destPath, body);
    } else {
      await pipeline(body, fs.createWriteStream(destPath));
    }

    return `/uploads/${fileKey}`;
  }

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: fileKey,
    Body: body,
    ContentType: mimetype,
    ...(contentLength !== undefined ? { ContentLength: contentLength } : {}),
  });

  await s3Client.send(command);

  // Return the public URL for the file
  return `${publicUrl}/${fileKey}`;
};
