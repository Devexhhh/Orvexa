import { Request, Response } from "express";
import { AppError } from "@shared/errors/AppError";
import { storeFile } from "./storage.service";

export async function uploadFileController(req: Request, res: Response) {
    const file = req.file;

    if (!file) {
        throw new AppError("No file uploaded", 400);
    }

    let fileUrl: string;

    try {
        fileUrl = await storeFile(file);
    } catch (error) {
        console.error("UPLOAD ERROR:", error);
        throw new AppError("The file could not be stored", 502);
    }

    return res.status(200).json({
        success: true,
        file: {
            fileUrl,
            fileName: file.originalname,
            fileSize: file.size,
            mimeType: file.mimetype,
        },
    });
}
