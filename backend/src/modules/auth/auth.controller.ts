import { Request, Response } from "express";
import { generateToken } from "./jwt";
import { prisma } from "@database/prisma";
import { AppError } from "@shared/errors/AppError";
import { primaryClientUrl } from "@config/env";

export function googleCallback(req: Request, res: Response) {
    const user = req.user as any;
    const token = generateToken(user.id);
    const frontendUrl = `${primaryClientUrl}/auth/callback`;
    return res.redirect(`${frontendUrl}?token=${token}`);
}

export async function getCurrentUser(req: Request, res: Response) {
    const user = await prisma.user.findUnique({
        where: {
            id: req.userId,
        },
        select: {
            id: true,
            username: true,
            email: true,
            avatar: true,
        },
    });

    if (!user) {
        throw new AppError("This account no longer exists", 401);
    }

    res.setHeader("Cache-Control", "no-store");

    return res.status(200).json({
        success: true,
        user,
    });
}
