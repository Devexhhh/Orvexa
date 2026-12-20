"use client";

import { useEffect } from "react";
import useConversationSync from "@/hooks/useConversationSync";
import { useActiveRoom, useRoomStore } from "@/store/room.store";
import ChatWindow from "./chat-window";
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
        <div className="flex h-dvh">
            <Sidebar />
            {room ? (
                <ChatWindow key={room.id} room={room} />
            ) : (
                <main className="hidden flex-1 items-center justify-center p-6 text-muted md:flex">
                    Choose a conversation to start reading.
                </main>
            )}
        </div>
    );
}
