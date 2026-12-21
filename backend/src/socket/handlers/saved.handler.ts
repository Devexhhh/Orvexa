import {
    hideMessageService,
    setMessageSavedService,
} from "@modules/messages/message.service";
import { CustomWebSocket } from "../types/ws.types";
import { SocketEvent } from "../types/event.types";
import { broadcastMessage } from "../utils/broadcast";
import { emitToUser } from "../utils/userEmitter";
import { parseSocketEvent } from "../middleware/validateEvent";
import { requireRoomSubscription } from "../middleware/requireRoom";
import { hideMessageSchema, saveMessageSchema } from "../schemas/edit.schema";

//
// Bookmark: keep a copy of a message in Saved messages, or drop it
//
export async function handleSaveMessage(ws: CustomWebSocket, data: unknown) {
    const { roomId, messageId, saved } = parseSocketEvent(saveMessageSchema, data);

    if (!requireRoomSubscription(ws, roomId)) {
        return;
    }

    const result = await setMessageSavedService(messageId, roomId, ws.userId!, saved);

    // Only the owner is in their Saved messages room
    if (result.added) {
        await broadcastMessage(result.savedRoomId, SocketEvent.MESSAGE_RECEIVED, result.added);
    }

    if (result.removedId) {
        await broadcastMessage(result.savedRoomId, SocketEvent.MESSAGE_REMOVED, {
            roomId: result.savedRoomId,
            messageId: result.removedId,
            savedFromId: messageId,
        });
    }
}

//
// "Delete for me" on a deleted message: only this user's devices hear of it
//
export async function handleHideMessage(ws: CustomWebSocket, data: unknown) {
    const { roomId, messageId } = parseSocketEvent(hideMessageSchema, data);

    if (!requireRoomSubscription(ws, roomId)) {
        return;
    }

    await hideMessageService(messageId, roomId, ws.userId!);

    await emitToUser(ws.userId!, SocketEvent.MESSAGE_REMOVED, { roomId, messageId });
}
