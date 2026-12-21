import { NextFunction, Request, Response } from "express";
import { verifyToken } from "./jwt";

export function authenticate(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    const [scheme, token] = (req.headers.authorization || "").split(" ");

    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized",
        });
    }

    try {
        req.userId = verifyToken(token).userId;
    } catch {
        return res.status(401).json({
            success: false,
            message: "Invalid token",
        });
    }

    next();
}
