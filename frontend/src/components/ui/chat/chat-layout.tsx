"use client";

import { useEffect } from "react";
import useConversationSync from "@/hooks/useConversationSync";
import { useActiveRoom, useRoomStore } from "@/store/room.store";
import ChatWindow from "./chat-window";
import NavRail from "./nav-rail";
import Sidebar from "./sidebar";
import type { CSSProperties } from "react";
import { Ripple } from "../ripple";

export default function ChatLayout() {
    useConversationSync();

    const room = useActiveRoom();
    const unreadCount = useRoomStore((state) =>
        state.rooms.reduce((total, item) => total + item.unreadCount, 0),
    );

    useEffect(() => {
        document.title = unreadCount > 0 ? `(${unreadCount}) Orvexa` : "Orvexa";
    }, [unreadCount]);

    return (
        <div className="flex h-dvh flex-col-reverse md:flex-row md:gap-1">
            <NavRail />
            <Sidebar />
            {room ? (
                <ChatWindow key={room.id} room={room} />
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
        </div>
    );
}
