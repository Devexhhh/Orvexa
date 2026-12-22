import { toggleReactionService } from "@modules/messages/message.service";
import { CustomWebSocket } from "../types/ws.types";
import { SocketEvent } from "../types/event.types";
import { broadcastMessage } from "../utils/broadcast";
import { parseSocketEvent } from "../middleware/validateEvent";
import { requireRoomSubscription } from "../middleware/requireRoom";
import { toggleReactionSchema } from "../schemas/edit.schema";
import { recordPulseActivity } from "@modules/pulse/pulse.service";

export async function handleToggleReaction(
    ws: CustomWebSocket,
    data: unknown,
) {
    const { roomId, messageId, emoji } = parseSocketEvent(toggleReactionSchema, data);

    if (!requireRoomSubscription(ws, roomId)) {
        return;
    }

    const { reactions, driftId } = await toggleReactionService(
        messageId,
        roomId,
        ws.userId!,
        emoji,
    );

    await broadcastMessage(roomId, SocketEvent.MESSAGE_REACTIONS_UPDATED, {
        roomId,
        messageId,
        driftId,
        reactions,
    });

    await recordPulseActivity(roomId, "reaction", ws.userId);
}
