"use client";

import { useSyncExternalStore } from "react";
import { FlickeringGrid } from "../flickering-grid";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
    const motion = window.matchMedia(REDUCED_MOTION);
    const theme = new MutationObserver(onChange);

    motion.addEventListener("change", onChange);
    theme.observe(document.documentElement, { attributeFilter: ["class", "data-accent"] });

    return () => {
        motion.removeEventListener("change", onChange);
        theme.disconnect();
    };
}

// The grid colour for the current theme, or "" while reduced motion is on
function getSnapshot() {
    if (window.matchMedia(REDUCED_MOTION).matches) {
        return "";
    }

    return getComputedStyle(document.documentElement).getPropertyValue("--grid").trim();
}

//
// A sparse grid that slowly flickers behind the messages and fades out
// towards the composer, so it never sits behind what you are writing
//
export default function ChatBackdrop() {
    const color = useSyncExternalStore(subscribe, getSnapshot, () => "");

    if (!color) {
        return null;
    }

    return (
        <FlickeringGrid
            aria-hidden
            className="pointer-events-none absolute inset-0 overflow-hidden mask-[linear-gradient(to_bottom,black_25%,transparent_95%)]"
            color={color}
            squareSize={3}
            gridGap={15}
            flickerChance={0.12}
            maxOpacity={document.documentElement.classList.contains("dark") ? 0.22 : 0.12}
        />
    );
}
