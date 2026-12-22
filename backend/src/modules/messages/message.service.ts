import { Prisma } from "@database/generated";
import { AppError } from "@shared/errors/AppError";
import { deleteMessageNotificationsService } from "@modules/notifications/notification.service";
import { isTrustedFileUrl } from "@modules/uploads/storage.service";
import { isRoomMemberService } from "@modules/rooms/room.service";
import {
    createMessage,
    findMessage,
    findSavedCopy,
    findSavedOriginalIds,
    findSavedRoomId,
    getRoomMessages,
    searchRoomMessages,
    hideMessageForUser,
    removeMessage,
    getUnreadCount,
    markRoomAsRead,
    softDeleteMessage,
    toggleReaction,
    updateMessageContent,
} from "./message.repository";
import {
    groupReactions,
    MessageType,
    PersistMessageDTO,
    toMessageResponse,
} from "./message.types";

//
// Load a message that can still be changed, making sure it
// belongs to the room the caller was authorized for
//
async function getActiveMessage(messageId: string, roomId: string) {
    const message = await findMessage(messageId);

    if (!message || message.roomId !== roomId) {
        throw new AppError("Message not found", 404);
    }

    if (message.isDeleted) {
        throw new AppError("This message was deleted", 400);
    }

    return message;
}

async function getOwnMessage(messageId: string, roomId: string, userId: string) {
    const message = await getActiveMessage(messageId, roomId);

    if (message.senderId !== userId) {
        throw new AppError("You can only change your own messages", 403);
    }

    return message;
}

export async function createMessageService(data: PersistMessageDTO) {
    const { fileUrl, fileName, fileSize, ...message } = data;
    const isAttachment = data.type !== MessageType.TEXT;

    //
    // Attachment links are shown to everyone in the room,
    // so only accept files that went through our upload endpoint
    //
    if (isAttachment && !(fileUrl && isTrustedFileUrl(fileUrl))) {
        throw new AppError("Invalid attachment", 400);
    }

    if (data.replyToId) {
        const quoted = await getActiveMessage(data.replyToId, data.roomId);

        // A reply stays in the timeline it was written in
        if ((quoted.driftId ?? null) !== (data.driftId ?? null)) {
            throw new AppError("You can only reply to a message in the same conversation", 400);
        }
    }

    return toMessageResponse(
        await createMessage(
            isAttachment
                ? { ...message, fileUrl, fileName, fileSize }
                : message,
        ),
    );
}

//
// What a forwarded copy carries over: the original's content, never
// whatever the client claims it said. The sender must be able to read it.
//
export async function forwardedContentService(messageId: string, userId: string) {
    const original = await findMessage(messageId);

    if (!original || !(await isRoomMemberService(original.roomId, userId))) {
        throw new AppError("Message not found", 404);
    }

    if (original.isDeleted) {
        throw new AppError("This message was deleted", 400);
    }

    return {
        type: original.type as MessageType,
        content: original.content,
        fileUrl: original.fileUrl ?? undefined,
        fileName: original.fileName ?? undefined,
        fileSize: original.fileSize ?? undefined,
        isForwarded: true,
    };
}

export async function getRoomMessagesService(
    roomId: string,
    userId: string,
    limit: number,
    cursor?: string,
    driftId: string | null = null,
) {
    const messages = await getRoomMessages(roomId, userId, limit, cursor, driftId);
    const savedRoomId = await findSavedRoomId(userId);

    //
    // Which of these the user keeps in Saved messages, for the bookmark
    //
    const savedIds =
        savedRoomId && savedRoomId !== roomId
            ? await findSavedOriginalIds(savedRoomId, messages.map((message) => message.id))
            : [];

    return { messages: messages.map(toMessageResponse), savedIds };
}

export async function getUnreadCountService(roomId: string, userId: string) {
    return getUnreadCount(roomId, userId);
}

export async function markRoomAsReadService(roomId: string, userId: string) {
    return markRoomAsRead(roomId, userId);
}

export async function editMessageService(
    messageId: string,
    roomId: string,
    userId: string,
    content: string,
) {
    const message = await getOwnMessage(messageId, roomId, userId);

    if (message.type !== MessageType.TEXT) {
        throw new AppError("Only text messages can be edited", 400);
    }

    return updateMessageContent(messageId, content);
}

export async function deleteMessageService(
    messageId: string,
    roomId: string,
    userId: string,
) {
    const own = await getOwnMessage(messageId, roomId, userId);

    //
    // In Saved messages nobody else needs to see that something was
    // there, so the message goes completely
    //
    if (roomId === (await findSavedRoomId(userId))) {
        await removeMessage(messageId);

        return { removed: true as const, savedFromId: own.savedFromId };
    }

    const message = await softDeleteMessage(messageId);

    await deleteMessageNotificationsService(messageId);

    return { removed: false as const, message };
}

//
// Keeps or drops the copy of a message in the user's Saved messages.
// Asking for the state it is already in changes nothing, so tapping
// the bookmark twice can never make two copies.
//
export async function setMessageSavedService(
    messageId: string,
    roomId: string,
    userId: string,
    saved: boolean,
) {
    const savedRoomId = await findSavedRoomId(userId);

    if (!savedRoomId) {
        throw new AppError("Saved messages are not set up yet", 409);
    }

    if (roomId === savedRoomId) {
        throw new AppError("This is already in Saved messages", 400);
    }

    const existing = await findSavedCopy(savedRoomId, messageId);

    if (!saved) {
        if (existing) {
            await removeMessage(existing.id);
        }

        return { savedRoomId, added: null, removedId: existing?.id ?? null };
    }

    if (existing) {
        return { savedRoomId, added: null, removedId: null };
    }

    const original = await getActiveMessage(messageId, roomId);

    try {
        const added = await createMessage({
            roomId: savedRoomId,
            senderId: userId,
            type: original.type as MessageType,
            content: original.content,
            fileUrl: original.fileUrl ?? undefined,
            fileName: original.fileName ?? undefined,
            fileSize: original.fileSize ?? undefined,
            savedFromId: messageId,
        });

        return { savedRoomId, added: toMessageResponse(added), removedId: null };
    } catch (error) {
        //
        // Another tap saved it a moment earlier
        //
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            return { savedRoomId, added: null, removedId: null };
        }

        throw error;
    }
}

//
// "Delete for me": a deleted message disappears from this user's view only
//
export async function hideMessageService(messageId: string, roomId: string, userId: string) {
    const message = await findMessage(messageId);

    if (!message || message.roomId !== roomId) {
        throw new AppError("Message not found", 404);
    }

    if (!message.isDeleted) {
        throw new AppError("Only deleted messages can be removed for you", 400);
    }

    await hideMessageForUser(messageId, userId);
}

export async function toggleReactionService(
    messageId: string,
    roomId: string,
    userId: string,
    emoji: string,
) {
    const message = await getActiveMessage(messageId, roomId);

    return {
        driftId: message.driftId,
        reactions: groupReactions(await toggleReaction(messageId, userId, emoji)),
    };
}

export async function searchRoomMessagesService(
    roomId: string,
    userId: string,
    query: string,
    limit: number,
) {
    return searchRoomMessages(roomId, userId, query, limit);
}
