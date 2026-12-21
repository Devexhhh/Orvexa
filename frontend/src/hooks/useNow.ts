import { useSyncExternalStore } from "react";

//
// One shared 30-second clock, so "last seen 5 min ago" keeps counting
//
const TICK_MS = 30_000;
const listeners = new Set<() => void>();
let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
    listeners.add(listener);

    if (!timer) {
        now = Date.now();
        timer = setInterval(() => {
            now = Date.now();
            listeners.forEach((notify) => notify());
        }, TICK_MS);
    }

    return () => {
        listeners.delete(listener);

        if (listeners.size === 0) {
            clearInterval(timer);
            timer = undefined;
        }
    };
}

export function useNow() {
    return useSyncExternalStore(subscribe, () => now, () => 0);
}
