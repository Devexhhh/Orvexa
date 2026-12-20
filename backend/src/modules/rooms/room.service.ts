import { AppError } from "@shared/errors/AppError";
import { prisma } from "@database/prisma";
import { RoomRole } from "@database/generated";
import { CreateRoomDTO } from "./room.types";
import {
    createGroupRoom,
    createSavedRoomIfMissing,
    renameRoom,
    findMembership,
    removeMember,
    addUserToRoom,
    getUserRoomIds,
    isRoomMember,
    findRoomById,
    findDirectRoom,
    createDirectRoom,
    getUserConversations,
    getConversationForUser,
} from "./room.repository";

//
// Load a group and the caller's membership in it
//
async function requireGroupMember(roomId: string, userId: string) {
    const room = await findRoomById(roomId);

    if (!room) {
        throw new AppError("Room not found", 404);
    }

    if (!room.isGroup) {
        throw new AppError("This is only possible in group rooms", 400);
    }

    const membership = await findMembership(roomId, userId);

    if (!membership) {
        throw new AppError("You are not a member of this room", 403);
    }

    return { room, membership };
}

export async function createRoomService(
    data: CreateRoomDTO,
    creatorId: string,
) {
    const room = await createGroupRoom(data, creatorId);

    return (await getConversationForUser(room.id, creatorId))!;
}

export async function renameRoomService(
    roomId: string,
    requesterId: string,
    name: string,
) {
    const { membership } = await requireGroupMember(roomId, requesterId);

    if (membership.role !== RoomRole.OWNER) {
        throw new AppError("Only the owner can rename this room", 403);
    }

    return renameRoom(roomId, name);
}

//
// Members can leave; only the owner can remove someone else
//
export async function removeMemberService(
    roomId: string,
    requesterId: string,
    targetUserId: string,
) {
    const { membership } = await requireGroupMember(roomId, requesterId);

    if (targetUserId !== requesterId) {
        if (membership.role !== RoomRole.OWNER) {
            throw new AppError("Only the owner can remove members", 403);
        }

        if (!(await isRoomMember(roomId, targetUserId))) {
            throw new AppError("User is not a member of this room", 404);
        }
    }

    return {
        newOwnerId: await removeMember(roomId, targetUserId),
    };
}

//
// Add `targetUserId` to a group room on behalf of `requesterId`.
// Returns the new member and the room as the added user sees it,
// so the caller can notify both sides in realtime.
//
export async function addMemberService(
    roomId: string,
    requesterId: string,
    targetUserId: string,
) {
    const { room } = await requireGroupMember(roomId, requesterId);

    const targetUser = await prisma.user.findUnique({
        where: {
            id: targetUserId,
        },
        select: {
            id: true,
            username: true,
            avatar: true,
            lastSeen: true,
        },
    });

    if (!targetUser) {
        throw new AppError("User not found", 404);
    }

    if (await isRoomMember(roomId, targetUserId)) {
        throw new AppError("User is already a member of this room", 409);
    }

    const membership = await addUserToRoom(roomId, targetUserId);

    const conversation = await getConversationForUser(roomId, targetUserId);

    return {
        room,
        membership,
        member: { ...targetUser, role: membership.role },
        conversation: conversation!,
    };
}

export async function getUserRoomIdsService(userId: string) {
    return getUserRoomIds(userId);
}

export async function isRoomMemberService(roomId: string, userId: string) {
    return isRoomMember(roomId, userId);
}

//
// Returns the conversation for the current user, plus
// the conversation for the other user when the room is new
// (so the caller can push it to them in realtime).
//
export async function createOrGetDirectRoomService(
    currentUserId: string,
    targetUserId: string,
) {
    if (!targetUserId) {
        throw new AppError("targetUserId is required", 400);
    }

    if (currentUserId === targetUserId) {
        throw new AppError("Cannot create direct chat with yourself", 400);
    }

    const existingRoom = await findDirectRoom(currentUserId, targetUserId);

    if (existingRoom) {
        return {
            created: false,
            conversation: (await getConversationForUser(
                existingRoom.id,
                currentUserId,
            ))!,
            targetConversation: null,
        };
    }

    const room = await createDirectRoom(currentUserId, targetUserId);

    const [conversation, targetConversation] = await Promise.all([
        getConversationForUser(room.id, currentUserId),
        getConversationForUser(room.id, targetUserId),
    ]);

    return {
        created: true,
        conversation: conversation!,
        targetConversation: targetConversation!,
    };
}

//
// Everyone has a private room to keep messages for themselves.
// Returns it only when it was just created.
//
export async function ensureSavedRoomService(userId: string) {
    const roomId = await createSavedRoomIfMissing(userId);

    return roomId ? getConversationForUser(roomId, userId) : null;
}

export async function getUserConversationsService(userId: string) {
    const conversations = await getUserConversations(userId);

    return conversations.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
}
