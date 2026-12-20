import { Request, Response } from "express";
import { AppError } from "@shared/errors/AppError";
import { notifyUserUpdated } from "@socket/emitters/user.emitter";
import { updateProfileSchema } from "./user.schema";
import { getAllUsersService, updateProfileService } from "./user.service";

export async function getAllUsersController(req: Request, res: Response) {
    const users = await getAllUsersService(req.userId!);

    return res.status(200).json({
        success: true,
        users,
    });
}

export async function updateProfileController(req: Request, res: Response) {
    const parsed = updateProfileSchema.safeParse(req.body);

    if (!parsed.success) {
        throw new AppError("Names must be 2 to 32 characters", 400);
    }

    const user = await updateProfileService(req.userId!, parsed.data);

    await notifyUserUpdated(user);

    return res.status(200).json({
        success: true,
        user,
    });
}
