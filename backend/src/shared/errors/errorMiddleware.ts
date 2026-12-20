import { Request, Response, NextFunction } from "express";
import { MulterError } from "multer";
import { AppError } from "./AppError";

export function errorMiddleware(
    error: Error,
    req: Request,
    res: Response,
    next: NextFunction,
) {
    //
    // Known app error
    //
    if (error instanceof AppError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message,
        });
    }

    //
    // Upload limits
    //
    if (error instanceof MulterError) {
        const tooLarge = error.code === "LIMIT_FILE_SIZE";

        return res.status(tooLarge ? 413 : 400).json({
            success: false,
            message: tooLarge ? "Files can be up to 10 MB" : error.message,
        });
    }

    //
    // Unknown error
    //
    console.error(error);

    return res.status(500).json({
        success: false,
        message: "Internal server error",
    });
}
