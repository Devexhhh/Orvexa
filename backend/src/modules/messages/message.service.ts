import { AppError } from "@shared/errors/AppError";
import { deleteMessageNotificationsService } from "@modules/notifications/notification.service";
import { isTrustedFileUrl } from "@modules/uploads/storage.service";
import {
    createMessage,
    findMessage,
    getRoomMessages,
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
        await getActiveMessage(data.replyToId, data.roomId);
    }

    return toMessageResponse(
        await createMessage(
            isAttachment
                ? { ...message, fileUrl, fileName, fileSize }
                : message,
        ),
    );
}

export async function getRoomMessagesService(
    roomId: string,
    limit: number,
    cursor?: string,
) {
    const messages = await getRoomMessages(roomId, limit, cursor);

    return messages.map(toMessageResponse);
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
    await getOwnMessage(messageId, roomId, userId);

    const message = await softDeleteMessage(messageId);

    await deleteMessageNotificationsService(messageId);

    return message;
}

export async function toggleReactionService(
    messageId: string,
    roomId: string,
    userId: string,
    emoji: string,
) {
    await getActiveMessage(messageId, roomId);

    return groupReactions(await toggleReaction(messageId, userId, emoji));
}
