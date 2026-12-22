import { useSyncExternalStore } from "react";

//
// Whether this person wants to see rooms' Pulse. On unless turned off.
//
const KEY = "pulse";
const EVENT = "pulse-pref-change";

function subscribe(onChange: () => void) {
    window.addEventListener(EVENT, onChange);
    window.addEventListener("storage", onChange);

    return () => {
        window.removeEventListener(EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
}

export function setPulseEnabled(enabled: boolean) {
    localStorage.setItem(KEY, enabled ? "on" : "off");
    window.dispatchEvent(new Event(EVENT));
}

export function usePulseEnabled() {
    return useSyncExternalStore(
        subscribe,
        () => localStorage.getItem(KEY) !== "off",
        () => false,
    );
}
