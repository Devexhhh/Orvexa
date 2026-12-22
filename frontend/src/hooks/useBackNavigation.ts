import { useEffect, useRef } from "react";
import { useLivingStore } from "@/store/living.store";
import { useRoomStore } from "@/store/room.store";

// Below these widths the layer covers what was there before it
const CHAT_COVERS = "(max-width: 47.99rem)";
const PANEL_COVERS = "(max-width: 79.99rem)";

const DEPTH_KEY = "orvexaDepth";

const historyDepth = () => Number(window.history.state?.[DEPTH_KEY] ?? 0);

//
// The layers covering the conversation list right now, bottom first,
// each with the way to close it
//
function openLayers() {
    const { activeRoomId, openRoom } = useRoomStore.getState();
    const { panel, openPanel, replayRoomId } = useLivingStore.getState();
    const view = activeRoomId ? panel[activeRoomId] : null;
    const layers: (() => void)[] = [];

    if (!activeRoomId) {
        return layers;
    }

    if (window.matchMedia(CHAT_COVERS).matches) {
        layers.push(() => openRoom(null));
    }

    if (view && window.matchMedia(PANEL_COVERS).matches) {
        layers.push(() => openPanel(activeRoomId, null));

        if (view.view === "drift") {
            layers.push(() => openPanel(activeRoomId, { view: "drifts" }));
        } else if (view.view === "relic") {
            layers.push(() => openPanel(activeRoomId, { view: "relics" }));
        }
    }

    if (replayRoomId) {
        layers.push(() => useLivingStore.setState({ replayRoomId: null }));
    }

    return layers;
}

//
// Makes the phone's Back button (or gesture) close the top layer, as in
// any other app, instead of leaving Orvexa. Each open layer has one entry
// in the browser history; closing it on screen takes that entry back out.
//
export function useBackNavigation() {
    const depthRef = useRef(0);

    useEffect(() => {
        const sync = () => {
            if (!useRoomStore.getState().loaded) {
                return;
            }

            const wanted = openLayers().length;
            const extra = depthRef.current - wanted;

            while (depthRef.current < wanted) {
                depthRef.current += 1;
                window.history.pushState({ [DEPTH_KEY]: depthRef.current }, "");
            }

            if (extra > 0) {
                depthRef.current = wanted;
                window.history.go(-extra);
            }
        };

        const onPopState = () => {
            const target = historyDepth();

            // Our own history.go above, already accounted for
            if (target === depthRef.current) {
                return;
            }

            const goingBack = target < depthRef.current;

            //
            // A dialog or menu on top closes first; the layer under it stays
            //
            const popup = document.querySelector(
                "[data-slot=dialog-popup], [data-slot=alert-dialog-popup], [data-slot=menu-popup]",
            );

            if (goingBack && popup) {
                popup.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
                window.history.pushState({ [DEPTH_KEY]: depthRef.current }, "");
                return;
            }

            const layers = openLayers();

            depthRef.current = target;

            if (goingBack) {
                layers.slice(target).reverse().forEach((close) => close());
            }

            sync();
        };

        // A reload keeps the history entries of the layers that were open
        depthRef.current = historyDepth();
        sync();

        const offRooms = useRoomStore.subscribe(sync);
        const offLiving = useLivingStore.subscribe(sync);
        const queries = [CHAT_COVERS, PANEL_COVERS].map((query) => window.matchMedia(query));

        queries.forEach((query) => query.addEventListener("change", sync));
        window.addEventListener("popstate", onPopState);

        return () => {
            offRooms();
            offLiving();
            queries.forEach((query) => query.removeEventListener("change", sync));
            window.removeEventListener("popstate", onPopState);
        };
    }, []);
}
