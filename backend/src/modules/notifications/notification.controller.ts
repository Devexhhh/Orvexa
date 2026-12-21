import { Request, Response } from "express";
import {
    getUserNotificationsService,
    markAllNotificationsAsReadService,
    markNotificationAsReadService,
} from "./notification.service";

export async function getNotificationsController(
    req: Request,
    res: Response,
) {
    const notifications = await getUserNotificationsService(req.userId!);

    return res.status(200).json({
        success: true,
        notifications,
    });
}

export async function markNotificationAsReadController(
    req: Request,
    res: Response,
) {
    const notification = await markNotificationAsReadService(
        String(req.params.notificationId),
        req.userId!,
    );

    return res.status(200).json({
        success: true,
        notification,
    });
}

export async function markAllNotificationsAsReadController(
    req: Request,
    res: Response,
) {
    await markAllNotificationsAsReadService(req.userId!);

    return res.status(200).json({
        success: true,
    });
}
