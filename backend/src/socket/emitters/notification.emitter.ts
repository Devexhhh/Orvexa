import { prisma } from "@database/prisma";
import { createNotificationService } from "@modules/notifications/notification.service";
import {
    CreateNotificationDTO,
    NotificationType,
} from "@modules/notifications/notification.types";
import { MessageResponse } from "@modules/messages/message.types";
import { SocketEvent } from "../types/event.types";
import { emitToUser } from "../utils/userEmitter";

async function notify(data: CreateNotificationDTO) {
    const notification = await createNotificationService(data);

    await emitToUser(data.userId, SocketEvent.NEW_NOTIFICATION, notification);
}

//
// Tell everyone else in the room about a new message
//
export async function notifyNewMessage(message: MessageResponse) {
    const room = await prisma.room.findUnique({
        where: {
            id: message.roomId,
        },
        select: {
            name: true,
            isDirect: true,
            members: {
                where: {
                    userId: {
                        not: message.senderId,
                    },
                },
                select: {
                    userId: true,
                },
            },
        },
    });

    if (!room) {
        return;
    }

    const title = room.isDirect
        ? message.sender.username
        : `${message.sender.username} in ${room.name}`;

    await Promise.all(
        room.members.map(({ userId }) =>
            notify({
                userId,
                type: NotificationType.MESSAGE,
                title,
                content: message.content,
                metadata: {
                    roomId: message.roomId,
                    messageId: message.id,
                },
            }),
        ),
    );
}

export async function notifyRoomInvite(
    userId: string,
    invitedById: string,
    room: { id: string; name: string },
) {
    const inviter = await prisma.user.findUnique({
        where: {
            id: invitedById,
        },
        select: {
            username: true,
        },
    });

    await notify({
        userId,
        type: NotificationType.ROOM_INVITE,
        title: room.name,
        content: `${inviter?.username ?? "Someone"} added you to this group`,
        metadata: {
            roomId: room.id,
        },
    });
}
