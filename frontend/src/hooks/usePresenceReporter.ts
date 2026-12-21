import { useEffect } from "react";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { useSocketStore } from "@/store/socket.store";
import { SocketEvent } from "@/types/socket";

// No input for this long counts as away
const IDLE_MS = 3 * 60_000;
const CHECK_MS = 30_000;

const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "focus"] as const;

//
// Tells the server when this tab is hidden or idle, and when it is in
// use again, so others can see "Away" instead of "Online"
//
export function usePresenceReporter() {
    const connected = useSocketStore((state) => state.connected);

    useEffect(() => {
        if (!connected) {
            return;
        }

        let lastActivity = Date.now();
        // A new connection starts out in use
        let reported = false;

        function report() {
            const away = document.hidden || Date.now() - lastActivity > IDLE_MS;

            if (away !== reported && sendSocketEvent({ event: SocketEvent.PRESENCE_STATUS, data: { away } })) {
                reported = away;
            }
        }

        function onActivity() {
            lastActivity = Date.now();

            if (reported) {
                report();
            }
        }

        ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));
        document.addEventListener("visibilitychange", report);
        const interval = setInterval(report, CHECK_MS);

        report();

        return () => {
            ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, onActivity));
            document.removeEventListener("visibilitychange", report);
            clearInterval(interval);
        };
    }, [connected]);
}
