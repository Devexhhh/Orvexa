"use client";

import { useEffect } from "react";
import { useAppHeight } from "@/hooks/useAppHeight";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import useConversationSync from "@/hooks/useConversationSync";
import { useActiveRoom, useRoomStore } from "@/store/room.store";
import ChatWindow from "./chat-window";
import NavRail from "./nav-rail";
import Sidebar from "./sidebar";
import type { CSSProperties } from "react";
import { Ripple } from "../ripple";
import { AnimatePresence } from "motion/react";
import { useLivingStore } from "@/store/living.store";
import LivingPanel from "../living/living-panel";
import DriftDialog from "../living/drift-dialog";
import RelicDialog from "../living/relic-dialog";
import Replay from "../living/replay";

export default function ChatLayout() {
    useConversationSync();
    useBackNavigation();
    useAppHeight();

    const driftFrom = useLivingStore((state) => state.driftFrom);
    const relicFrom = useLivingStore((state) => state.relicFrom);
    const replayRoomId = useLivingStore((state) => state.replayRoomId);

    const room = useActiveRoom();
    const unreadCount = useRoomStore((state) =>
        state.rooms.reduce((total, item) => total + item.unreadCount, 0),
    );

    useEffect(() => {
        document.title = unreadCount > 0 ? `(${unreadCount}) Orvexa` : "Orvexa";
    }, [unreadCount]);

    return (
        <div className="flex h-(--app-height,100dvh) flex-col-reverse pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] md:flex-row md:gap-1">
            <NavRail />
            <Sidebar />
            {room ? (
                <>
                    <ChatWindow key={room.id} room={room} />
                    {!room.isSaved && <LivingPanel key={`living-${room.id}`} room={room} />}
                </>
            ) : (
                <main className="relative my-2 mr-2 hidden flex-1 items-center justify-center overflow-hidden rounded-2xl border bg-sheet/80 p-6 backdrop-blur-2xl text-sm text-muted-foreground md:flex">
                    <Ripple
                        mainCircleSize={180}
                        mainCircleOpacity={0.14}
                        numCircles={6}
                        className="mask-[radial-gradient(circle,black,transparent_70%)]"
                        // Tints the rings with the theme's red
                        style={{ "--foreground": "var(--primary)" } as CSSProperties}
                    />
                    <p className="relative">Choose a conversation to start reading.</p>
                </main>
            )}

            {driftFrom && <DriftDialog message={driftFrom} />}
            {relicFrom && <RelicDialog roomId={relicFrom.roomId} messageIds={relicFrom.messageIds} />}
            <AnimatePresence>
                {replayRoomId && <Replay key={replayRoomId} roomId={replayRoomId} />}
            </AnimatePresence>
        </div>
    );
}
