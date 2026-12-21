"use client";

import { useEffect } from "react";
import useConversationSync from "@/hooks/useConversationSync";
import { useActiveRoom, useRoomStore } from "@/store/room.store";
import ChatWindow from "./chat-window";
import NavRail from "./nav-rail";
import Sidebar from "./sidebar";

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
                <main className="dotted my-2 mr-2 hidden flex-1 items-center justify-center rounded-2xl border bg-sheet p-6 text-sm text-muted-foreground md:flex">
                    Choose a conversation to start reading.
                </main>
            )}
        </div>
    );
}
