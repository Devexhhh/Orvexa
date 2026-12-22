import { useEffect } from "react";

//
// iPhones lay the on-screen keyboard over the page instead of shrinking it,
// which pushes the chat header off screen. This keeps --app-height at the
// height that is really visible, so header and composer both stay in view.
//
export function useAppHeight() {
    useEffect(() => {
        const viewport = window.visualViewport;

        if (!viewport || !window.matchMedia("(pointer: coarse)").matches) {
            return;
        }

        const root = document.documentElement;

        const update = () => {
            // Pinch zoom changes the visible height too; ignore that
            if (Math.abs(viewport.scale - 1) > 0.01) {
                return;
            }

            const keyboardOpen = window.innerHeight - viewport.height > 80;

            if (keyboardOpen) {
                root.style.setProperty("--app-height", `${viewport.height}px`);
                window.scrollTo(0, 0);
            } else {
                root.style.removeProperty("--app-height");
            }
        };

        viewport.addEventListener("resize", update);

        return () => {
            viewport.removeEventListener("resize", update);
            root.style.removeProperty("--app-height");
        };
    }, []);
}
