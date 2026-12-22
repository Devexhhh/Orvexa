import { z } from "zod";
import { setSignalService, SIGNALS } from "@modules/pulse/pulse.service";
import { CustomWebSocket } from "../types/ws.types";
import { parseSocketEvent } from "../middleware/validateEvent";
import { requireRoomSubscription } from "../middleware/requireRoom";

const signalSchema = z.object({
    roomId: z.string().min(1),
    // null clears it
    signal: z.enum(SIGNALS).nullable(),
});

//
// A member shares (or clears) their signal for a room
//
export async function handleSetSignal(ws: CustomWebSocket, data: unknown) {
    const { roomId, signal } = parseSocketEvent(signalSchema, data);

    if (!requireRoomSubscription(ws, roomId)) {
        return;
    }

    await setSignalService(roomId, ws.userId!, signal);
}
