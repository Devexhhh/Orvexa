import { prisma } from "@database/prisma";
import { messageInclude, PersistMessageDTO } from "./message.types";

const DELETED_MESSAGE_TEXT = "This message was deleted";

//
// Messages from others that `userId` has not read yet
//
function unreadWhere(roomId: string, userId: string) {
    return {
        roomId,
        // Drifts are read in their own panel
        driftId: null,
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

//
// One timeline: the room's main conversation, or one of its Drifts
//
export async function getRoomMessages(
    roomId: string,
    userId: string,
    limit: number,
    cursor?: string,
    driftId: string | null = null,
) {
    return prisma.message.findMany({
        where: {
            roomId,
            driftId,
            // Messages this user removed for themselves
            hiddenBy: {
                none: {
                    userId,
                },
            },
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

//
// The copy of `messageId` kept in a Saved messages room, if any
//
export async function findSavedCopy(savedRoomId: string, messageId: string) {
    return prisma.message.findUnique({
        where: {
            roomId_savedFromId: {
                roomId: savedRoomId,
                savedFromId: messageId,
            },
        },
    });
}

//
// Which of these messages have a copy in the Saved messages room
//
export async function findSavedOriginalIds(savedRoomId: string, messageIds: string[]) {
    const copies = await prisma.message.findMany({
        where: {
            roomId: savedRoomId,
            savedFromId: {
                in: messageIds,
            },
        },
        select: {
            savedFromId: true,
        },
    });

    return copies.map((copy) => copy.savedFromId!);
}

export async function findSavedRoomId(userId: string) {
    const room = await prisma.room.findUnique({
        where: {
            savedForId: userId,
        },
        select: {
            id: true,
        },
    });

    return room?.id ?? null;
}

//
// Removes the row completely. Only for Saved messages, where nobody
// else needs to see that something was there.
//
export async function removeMessage(messageId: string) {
    await prisma.$transaction([
        prisma.messageRead.deleteMany({
            where: {
                messageId,
            },
        }),
        prisma.message.delete({
            where: {
                id: messageId,
            },
        }),
    ]);
}

export async function hideMessageForUser(messageId: string, userId: string) {
    await prisma.messageHidden.upsert({
        where: {
            messageId_userId: {
                messageId,
                userId,
            },
        },
        create: {
            messageId,
            userId,
        },
        update: {},
    });
}

//
// Text messages in a room containing the query, newest first. Skips
// deleted messages and ones this user removed for themselves.
//
export async function searchRoomMessages(roomId: string, userId: string, query: string, limit: number) {
    return prisma.message.findMany({
        where: {
            roomId,
            driftId: null,
            isDeleted: false,
            content: { contains: query, mode: "insensitive" },
            hiddenBy: { none: { userId } },
        },
        select: { id: true, createdAt: true },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit,
    });
}
