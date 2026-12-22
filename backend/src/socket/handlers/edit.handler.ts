import { editMessageService } from "@modules/messages/message.service";
import { CustomWebSocket } from "../types/ws.types";
import { SocketEvent } from "../types/event.types";
import { broadcastMessage } from "../utils/broadcast";
import { parseSocketEvent } from "../middleware/validateEvent";
import { requireRoomSubscription } from "../middleware/requireRoom";
import { editMessageSchema } from "../schemas/edit.schema";

export async function handleEditMessage(
    ws: CustomWebSocket,
    data: unknown,
) {
    const { roomId, messageId, content } = parseSocketEvent(editMessageSchema, data);

    if (!requireRoomSubscription(ws, roomId)) {
        return;
    }

    const message = await editMessageService(messageId, roomId, ws.userId!, content);

    await broadcastMessage(roomId, SocketEvent.MESSAGE_EDITED, {
        roomId,
        messageId,
        driftId: message.driftId,
        content: message.content,
        editedAt: message.editedAt,
    });
}
