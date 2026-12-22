import { createMessageService, forwardedContentService } from "@modules/messages/message.service";
import { isRoomMemberService } from "@modules/rooms/room.service";
import { AppError } from "@shared/errors/AppError";
import { CustomWebSocket } from "../types/ws.types";
import { SocketEvent } from "../types/event.types";
import { notifyNewMessage } from "../emitters/notification.emitter";
import { broadcastMessage } from "../utils/broadcast";
import { sendSocketEvent } from "../utils/send";
import { parseSocketEvent } from "../middleware/validateEvent";
import { sendMessageSchema } from "../schemas/message.schema";
import { requireActiveDrift, touchDrift } from "@modules/drifts/drift.service";
import { recordPulseActivity } from "@modules/pulse/pulse.service";

export async function handleSendMessage(
    ws: CustomWebSocket,
    data: unknown,
) {
    const { clientId, forwardOfId, ...sent } = parseSocketEvent(sendMessageSchema, data);

    //
    // Only members can post
    //
    if (!(await isRoomMemberService(sent.roomId, ws.userId!))) {
        throw new AppError("You are not a member of this room", 403);
    }

    if (sent.driftId) {
        await requireActiveDrift(sent.roomId, sent.driftId);
    }

    // A forward is a fresh message (no reply) holding the original's content
    const message = forwardOfId
        ? {
            roomId: sent.roomId,
            driftId: sent.driftId,
            ...(await forwardedContentService(forwardOfId, ws.userId!)),
        }
        : sent;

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

    if (message.driftId) {
        await touchDrift(message.driftId);
    }

    await recordPulseActivity(message.roomId, "message", ws.userId);
    await notifyNewMessage(savedMessage);
}
