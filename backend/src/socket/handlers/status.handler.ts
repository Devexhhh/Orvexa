import { z } from "zod";
import { presenceManager } from "../managers/presenceManager";
import { parseSocketEvent } from "../middleware/validateEvent";
import { SocketEvent } from "../types/event.types";
import { CustomWebSocket } from "../types/ws.types";
import { broadcastPresence } from "./presence.handler";

const presenceStatusSchema = z.object({
    away: z.boolean(),
});

//
// A tab was hidden or left idle, or is in use again. The user is away
// only while none of their tabs or devices is in use.
//
export async function handlePresenceStatus(ws: CustomWebSocket, data: unknown) {
    const { away } = parseSocketEvent(presenceStatusSchema, data);
    const userId = ws.userId!;

    if (!!ws.away === away) {
        return;
    }

    ws.away = away;
    await presenceManager.setSocketAway(userId, away);

    await broadcastPresence(SocketEvent.USER_STATUS, userId, {
        away: !(await presenceManager.isActive(userId)),
    });
}
