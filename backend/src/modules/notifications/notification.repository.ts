import { prisma } from "@database/prisma";
import { CreateNotificationDTO } from "./notification.types";

export async function createNotification(data: CreateNotificationDTO) {
    return prisma.notification.create({
        data,
    });
}

export async function getUserNotifications(userId: string) {
    return prisma.notification.findMany({
        where: {
            userId,
        },

        orderBy: {
            createdAt: "desc",
        },

        take: 50,
    });
}

export async function markNotificationAsRead(
    notificationId: string,
    userId: string,
) {
    const { count } = await prisma.notification.updateMany({
        where: {
            id: notificationId,
            userId,
        },

        data: {
            isRead: true,
        },
    });

    if (count === 0) {
        return null;
    }

    return prisma.notification.findUnique({
        where: {
            id: notificationId,
        },
    });
}

export async function deleteMessageNotifications(messageId: string) {
    await prisma.notification.deleteMany({
        where: {
            metadata: {
                path: ["messageId"],
                equals: messageId,
            },
        },
    });
}

export async function markAllNotificationsAsRead(
    userId: string,
    roomId?: string,
) {
    const { count } = await prisma.notification.updateMany({
        where: {
            userId,
            isRead: false,
            ...(roomId
                ? {
                    metadata: {
                        path: ["roomId"],
                        equals: roomId,
                    },
                }
                : {}),
        },
        data: {
            isRead: true,
        },
    });

    return count;
}
