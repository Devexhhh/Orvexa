import { prisma } from "@database/prisma";
import { messageInclude, PersistMessageDTO } from "./message.types";

const DELETED_MESSAGE_TEXT = "This message was deleted";

//
// Messages from others that `userId` has not read yet
//
function unreadWhere(roomId: string, userId: string) {
    return {
        roomId,
        isDeleted: false,
        senderId: {
            not: userId,
        },
        reads: {
            none: {
                userId,
            },
        },
    };
}

export async function createMessage(data: PersistMessageDTO) {
    return prisma.message.create({
        data,
        include: messageInclude,
    });
}

export async function findMessage(messageId: string) {
    return prisma.message.findUnique({
        where: {
            id: messageId,
        },
    });
}

export async function getRoomMessages(
    roomId: string,
    limit: number,
    cursor?: string,
) {
    return prisma.message.findMany({
        where: {
            roomId,
        },
        include: messageInclude,
        orderBy: [
            {
                createdAt: "desc",
            },
            {
                id: "desc",
            },
        ],
        take: limit,
        cursor: cursor
            ? {
                id: cursor,
            }
            : undefined,
        skip: cursor ? 1 : 0,
    });
}

export async function getUnreadCount(roomId: string, userId: string) {
    return prisma.message.count({
        where: unreadWhere(roomId, userId),
    });
}

export async function markRoomAsRead(roomId: string, userId: string) {
    const unread = await prisma.message.findMany({
        where: unreadWhere(roomId, userId),
        select: {
            id: true,
        },
    });

    if (unread.length === 0) {
        return 0;
    }

    const result = await prisma.messageRead.createMany({
        data: unread.map((message) => ({
            messageId: message.id,
            userId,
        })),
        skipDuplicates: true,
    });

    return result.count;
}

export async function updateMessageContent(messageId: string, content: string) {
    return prisma.message.update({
        where: {
            id: messageId,
        },
        data: {
            content,
            isEdited: true,
            editedAt: new Date(),
        },
    });
}

//
// Keeps the row (so the conversation still makes sense)
// but removes everything the sender wrote or attached
//
export async function softDeleteMessage(messageId: string) {
    const [message] = await prisma.$transaction([
        prisma.message.update({
            where: {
                id: messageId,
            },
            data: {
                isDeleted: true,
                deletedAt: new Date(),
                content: DELETED_MESSAGE_TEXT,
                fileUrl: null,
                fileName: null,
                fileSize: null,
            },
        }),
        prisma.messageReaction.deleteMany({
            where: {
                messageId,
            },
        }),
    ]);

    return message;
}

export async function toggleReaction(
    messageId: string,
    userId: string,
    emoji: string,
) {
    const { count } = await prisma.messageReaction.deleteMany({
        where: {
            messageId,
            userId,
            emoji,
        },
    });

    if (count === 0) {
        await prisma.messageReaction.createMany({
            data: [{ messageId, userId, emoji }],
            skipDuplicates: true,
        });
    }

    return prisma.messageReaction.findMany({
        where: {
            messageId,
        },
        orderBy: {
            createdAt: "asc",
        },
        select: {
            emoji: true,
            userId: true,
        },
    });
}
