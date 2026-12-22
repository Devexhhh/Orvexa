import { prisma } from "@database/prisma";
import { Prisma, RoomRole } from "@database/generated";
import { getUnreadCount } from "@modules/messages/message.repository";
import { CreateRoomDTO } from "./room.types";

//
// Shape used to build a conversation for the sidebar
//
const conversationRoomInclude = {
    members: {
        orderBy: {
            joinedAt: "asc",
        },
        include: {
            user: {
                select: {
                    id: true,
                    username: true,
                    avatar: true,
                    lastSeen: true,
                },
            },
        },
    },
    messages: {
        orderBy: {
            createdAt: "desc",
        },
        take: 1,
        select: {
            id: true,
            type: true,
            content: true,
            createdAt: true,
            isDeleted: true,
            sender: {
                select: {
                    id: true,
                    username: true,
                },
            },
        },
    },
} satisfies Prisma.RoomInclude;

export type ConversationRoom = Prisma.RoomGetPayload<{
    include: typeof conversationRoomInclude;
}>;

//
// The creator is the group's owner
//
export async function createGroupRoom(data: CreateRoomDTO, creatorId: string) {
    return prisma.room.create({
        data: {
            name: data.name,
            isGroup: true,
            members: {
                create: {
                    userId: creatorId,
                    role: RoomRole.OWNER,
                },
            },
        },
    });
}

export async function renameRoom(roomId: string, name: string) {
    return prisma.room.update({
        where: {
            id: roomId,
        },
        data: {
            name,
        },
    });
}

export async function findMembership(roomId: string, userId: string) {
    return prisma.roomMember.findUnique({
        where: {
            userId_roomId: {
                userId,
                roomId,
            },
        },
    });
}

//
// Remove a member. If the owner leaves, the longest-standing member
// takes over; if nobody is left, the room and its history are deleted.
// Returns the new owner's id when ownership changed.
//
export async function removeMember(roomId: string, userId: string) {
    return prisma.$transaction(async (tx) => {
        const removed = await tx.roomMember.delete({
            where: {
                userId_roomId: {
                    userId,
                    roomId,
                },
            },
        });

        const next = await tx.roomMember.findFirst({
            where: {
                roomId,
            },
            orderBy: {
                joinedAt: "asc",
            },
        });

        if (!next) {
            await tx.messageRead.deleteMany({ where: { message: { roomId } } });
            await tx.message.deleteMany({ where: { roomId } });
            await tx.room.delete({ where: { id: roomId } });

            return null;
        }

        if (removed.role !== RoomRole.OWNER) {
            return null;
        }

        await tx.roomMember.update({
            where: {
                id: next.id,
            },
            data: {
                role: RoomRole.OWNER,
            },
        });

        return next.userId;
    });
}

export async function findRoomById(roomId: string) {
    return prisma.room.findUnique({
        where: {
            id: roomId,
        },
    });
}

export async function addUserToRoom(
    roomId: string,
    userId: string,
) {
    return prisma.roomMember.create({
        data: {
            roomId,
            userId,
        },
    });
}

export async function getUserRoomIds(userId: string) {
    const memberships = await prisma.roomMember.findMany({
        where: {
            userId,
        },
        select: {
            roomId: true,
        },
    });

    return memberships.map((membership) => membership.roomId);
}

export async function isRoomMember(roomId: string, userId: string) {
    const membership = await prisma.roomMember.findUnique({
        where: {
            userId_roomId: {
                userId,
                roomId,
            },
        },
    });
    return !!membership;
}

export async function findDirectRoom(
    userA: string,
    userB: string,
) {
    const rooms = await prisma.room.findMany({
        where: {
            isDirect: true,
            members: {
                some: {
                    userId: userA,
                },
            },
        },

        include: {
            members: true,
        },
    });

    return rooms.find((room) => {
        const memberIds = room.members.map((member) => member.userId);

        return (
            memberIds.length === 2 &&
            memberIds.includes(userA) &&
            memberIds.includes(userB)
        );
    });
}

export async function createDirectRoom(
    userA: string,
    userB: string,
) {
    return prisma.room.create({
        data: {
            name: "Direct Chat",

            isGroup: false,

            isDirect: true,

            members: {
                create: [
                    {
                        userId: userA,
                    },

                    {
                        userId: userB,
                    },
                ],
            },
        },

        include: {
            members: true,
        },
    });
}

//
// Returns the new room's id, or null when the user already has one
//
export async function createSavedRoomIfMissing(userId: string) {
    const existing = await prisma.room.findUnique({
        where: {
            savedForId: userId,
        },
        select: {
            id: true,
        },
    });

    if (existing) {
        return null;
    }

    try {
        const room = await prisma.room.create({
            data: {
                name: "Saved messages",
                savedForId: userId,
                members: {
                    create: {
                        userId,
                        role: RoomRole.OWNER,
                    },
                },
            },
        });

        return room.id;
    } catch (error) {
        //
        // Another tab created it at the same moment
        //
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            return null;
        }

        throw error;
    }
}

//
// Map a room to the conversation shape
// as seen by `userId`
//
function toConversation(
    room: ConversationRoom,
    userId: string,
    unreadCount: number,
) {
    let displayName = room.name;
    let avatar: string | null = null;

    if (room.isDirect) {
        const otherUser = room.members.find(
            (member) => member.userId !== userId,
        )?.user;

        if (otherUser) {
            displayName = otherUser.username;
            avatar = otherUser.avatar || null;
        }
    }

    return {
        id: room.id,
        roomId: room.id,
        name: displayName,
        avatar,
        isDirect: room.isDirect,
        isGroup: room.isGroup,
        isSaved: room.savedForId !== null,
        unreadCount,
        lastMessage: room.messages[0] || null,
        updatedAt: room.messages[0]?.createdAt || room.createdAt,
        members: room.members.map((member) => ({
            ...member.user,
            role: member.role,
        })),
    };
}

export type Conversation = ReturnType<typeof toConversation>;

//
// The preview skips messages the user removed for themselves
//
function conversationIncludeFor(userId: string) {
    return {
        ...conversationRoomInclude,
        messages: {
            ...conversationRoomInclude.messages,
            where: {
                // The chat list previews the main conversation only
                driftId: null,
                hiddenBy: {
                    none: {
                        userId,
                    },
                },
            },
        },
    };
}

export async function getConversationForUser(
    roomId: string,
    userId: string,
) {
    const room = await prisma.room.findUnique({
        where: {
            id: roomId,
        },
        include: conversationIncludeFor(userId),
    });

    if (!room) {
        return null;
    }

    const unreadCount = await getUnreadCount(room.id, userId);

    return toConversation(room, userId, unreadCount);
}

export async function getUserConversations(userId: string) {
    const memberships = await prisma.roomMember.findMany({
        where: {
            userId,
        },

        include: {
            room: {
                include: conversationIncludeFor(userId),
            },
        },
    });

    return Promise.all(
        memberships.map(async (membership) => {
            const unreadCount = await getUnreadCount(membership.roomId, userId);

            return toConversation(membership.room, userId, unreadCount);
        }),
    );
}
