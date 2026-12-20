import {
    createNotification,
    deleteMessageNotifications,
    getUserNotifications,
    markAllNotificationsAsRead,
    markNotificationAsRead,
} from "./notification.repository";

import { CreateNotificationDTO } from "./notification.types";
import { AppError } from "@shared/errors/AppError";

export async function createNotificationService(data: CreateNotificationDTO) {
    return createNotification(data);
}

export async function getUserNotificationsService(userId: string) {
    return getUserNotifications(userId);
}

export async function markNotificationAsReadService(
    notificationId: string,
    userId: string,
) {
    const notification = await markNotificationAsRead(notificationId, userId);

    if (!notification) {
        throw new AppError("Notification not found", 404);
    }

    return notification;
}

//
// Notifications quote the message, so they go when it is deleted
//
export async function deleteMessageNotificationsService(messageId: string) {
    return deleteMessageNotifications(messageId);
}

//
// All of the user's notifications, or only those about one room
//
export async function markAllNotificationsAsReadService(
    userId: string,
    roomId?: string,
) {
    return markAllNotificationsAsRead(userId, roomId);
}
