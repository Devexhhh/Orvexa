import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import { AppError } from "@shared/errors/AppError";
import { allowedMimeTypes, MAX_FILE_SIZE } from "@modules/uploads/fileValidator";

export const uploadsDir = path.join(process.cwd(), "uploads");

fs.mkdirSync(uploadsDir, {
    recursive: true,
});

const storage = multer.diskStorage({
    destination: uploadsDir,

    filename(_req, file, cb) {
        cb(null, `${randomUUID()}${allowedMimeTypes[file.mimetype]}`);
    },
});

export const upload = multer({
    storage,
    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1,
    },
    fileFilter(_req, file, cb) {
        if (allowedMimeTypes[file.mimetype]) {
            cb(null, true);
        } else {
            cb(new AppError("This file type is not supported", 415));
        }
    },
});
