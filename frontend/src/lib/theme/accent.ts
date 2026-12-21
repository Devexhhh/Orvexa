import { useSyncExternalStore } from "react";
import { ACCENT_IDS, ACCENT_STORAGE_KEY as STORAGE_KEY } from "./accent-script";

export type AccentId = (typeof ACCENT_IDS)[number];

export interface Accent {
    id: AccentId;
    name: string;
    // The colour shown in pickers
    swatch: string;
    // Sign-in background: the satin and its highlight
    silk: string;
    sheen: string;
}

export const ACCENTS: Accent[] = [
    { id: "red", name: "Crimson", swatch: "#a4161a", silk: "#a4161a", sheen: "#e5383b" },
    { id: "blue", name: "Blue", swatch: "#3b00db", silk: "#3b00db", sheen: "#7a5cff" },
    { id: "teal", name: "Teal", swatch: "#008080", silk: "#008080", sheen: "#3fd0c9" },
    { id: "violet", name: "Violet", swatch: "#8000ff", silk: "#8000ff", sheen: "#b77dff" },
    { id: "grey", name: "Grey", swatch: "#f5f5f5", silk: "#5c5c5c", sheen: "#f5f5f5" },
];

const CHANGE_EVENT = "accent-change";

function isAccent(value: string | null): value is AccentId {
    return ACCENTS.some((accent) => accent.id === value);
}

function read(): AccentId {
    const value = document.documentElement.dataset.accent ?? null;

    return isAccent(value) ? value : "red";
}

export function setAccent(id: AccentId) {
    document.documentElement.dataset.accent = id;

    try {
        localStorage.setItem(STORAGE_KEY, id);
    } catch {}

    window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
    // Another tab picked a colour
    function onStorage(event: StorageEvent) {
        if (event.key === STORAGE_KEY && isAccent(event.newValue)) {
            document.documentElement.dataset.accent = event.newValue;
            onChange();
        }
    }

    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener("storage", onStorage);

    return () => {
        window.removeEventListener(CHANGE_EVENT, onChange);
        window.removeEventListener("storage", onStorage);
    };
}

export function useAccent(): Accent {
    const id = useSyncExternalStore(subscribe, read, () => "red" as AccentId);

    return ACCENTS.find((accent) => accent.id === id)!;
}
