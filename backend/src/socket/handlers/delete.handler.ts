import { deleteMessageService } from "@modules/messages/message.service";
import { CustomWebSocket } from "../types/ws.types";
import { SocketEvent } from "../types/event.types";
import { broadcastMessage } from "../utils/broadcast";
import { parseSocketEvent } from "../middleware/validateEvent";
import { requireRoomSubscription } from "../middleware/requireRoom";
import { deleteMessageSchema } from "../schemas/edit.schema";

export async function handleDeleteMessage(
    ws: CustomWebSocket,
    data: unknown,
) {
    const { roomId, messageId } = parseSocketEvent(deleteMessageSchema, data);

    if (!requireRoomSubscription(ws, roomId)) {
        return;
    }

    const result = await deleteMessageService(messageId, roomId, ws.userId!);

    if (result.removed) {
        await broadcastMessage(roomId, SocketEvent.MESSAGE_REMOVED, {
            roomId,
            messageId,
            savedFromId: result.savedFromId,
        });

        return;
    }

    await broadcastMessage(roomId, SocketEvent.MESSAGE_DELETED, {
        roomId,
        messageId,
        driftId: result.message.driftId,
        content: result.message.content,
        deletedAt: result.message.deletedAt,
    });
}
