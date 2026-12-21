import { createMessageService } from "@modules/messages/message.service";
import { isRoomMemberService } from "@modules/rooms/room.service";
import { AppError } from "@shared/errors/AppError";
import { CustomWebSocket } from "../types/ws.types";
import { SocketEvent } from "../types/event.types";
import { notifyNewMessage } from "../emitters/notification.emitter";
import { broadcastMessage } from "../utils/broadcast";
import { sendSocketEvent } from "../utils/send";
import { parseSocketEvent } from "../middleware/validateEvent";
import { sendMessageSchema } from "../schemas/message.schema";

export async function handleSendMessage(
    ws: CustomWebSocket,
    data: unknown,
) {
    const { clientId, ...message } = parseSocketEvent(sendMessageSchema, data);

    //
    // Only members can post
    //
    if (!(await isRoomMemberService(message.roomId, ws.userId!))) {
        throw new AppError("You are not a member of this room", 403);
    }

    const savedMessage = await createMessageService({
        ...message,
        senderId: ws.userId!,
    });

    await broadcastMessage(message.roomId, SocketEvent.MESSAGE_RECEIVED, {
        ...savedMessage,
        clientId,
    });

    sendSocketEvent(ws, SocketEvent.MESSAGE_DELIVERED, {
        messageId: savedMessage.id,
        clientId,
    });

    await notifyNewMessage(savedMessage);
}
