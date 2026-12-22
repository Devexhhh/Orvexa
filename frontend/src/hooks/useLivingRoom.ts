import { useEffect } from "react";
import { getDrifts, getPulse, getRelics } from "@/services/living.service";
import { useLivingStore } from "@/store/living.store";
import { useSocketStore } from "@/store/socket.store";

// A room's mood settles when nothing happens, so check it now and then
const PULSE_REFRESH_MS = 2 * 60 * 1000;

//
// Drifts, Relics and Pulse of the open room: loaded on open and after a
// reconnect, then kept current by socket events
//
export function useLivingRoom(roomId: string, enabled: boolean) {
    const connected = useSocketStore((state) => state.connected);

    useEffect(() => {
        if (!enabled || !connected) {
            return;
        }

        const living = useLivingStore.getState();

        getDrifts(roomId).then((drifts) => living.setDrifts(roomId, drifts)).catch(console.error);
        getRelics(roomId).then((relics) => living.setRelics(roomId, relics)).catch(console.error);

        const refreshPulse = () => getPulse(roomId).then(living.setPulse).catch(console.error);

        refreshPulse();

        const timer = setInterval(refreshPulse, PULSE_REFRESH_MS);

        return () => clearInterval(timer);
    }, [roomId, enabled, connected]);
}
