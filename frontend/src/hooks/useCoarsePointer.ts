import { useSyncExternalStore } from "react";

//
// Whether the main pointer is a finger (phones, tablets) rather than a mouse
//
const QUERY = "(pointer: coarse)";

function subscribe(onChange: () => void) {
    const media = window.matchMedia(QUERY);
    media.addEventListener("change", onChange);

    return () => media.removeEventListener("change", onChange);
}

export function useCoarsePointer() {
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(QUERY).matches,
        () => false,
    );
}
