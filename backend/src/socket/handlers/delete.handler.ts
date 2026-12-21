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

    const message = await deleteMessageService(messageId, roomId, ws.userId!);

    await broadcastMessage(roomId, SocketEvent.MESSAGE_DELETED, {
        roomId,
        messageId,
        content: message.content,
        deletedAt: message.deletedAt,
    });
}
