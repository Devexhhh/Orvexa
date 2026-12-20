"use client";

import { useState } from "react";
import { LogOut, SquarePen, Users } from "lucide-react";
import { messagePreview } from "@/lib/chat/preview";
import { formatListTime } from "@/lib/utils/date";
import { useAuthStore } from "@/store/auth.store";
import { usePresenceStore } from "@/store/presence.store";
import { useRoomStore } from "@/store/room.store";
import { useSocketStore } from "@/store/socket.store";
import { useTypingStore } from "@/store/typing.store";
import { Conversation } from "@/types/conversation";
import Avatar from "../avatar";
import CreateRoomModal from "../modals/create-room-modal";
import NewChatModal from "../modals/new-chat-modal";
import NotificationBell from "./notification-bell";

function ConversationItem({ room }: { room: Conversation }) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const active = useRoomStore((state) => state.activeRoomId === room.id);
    const openRoom = useRoomStore((state) => state.openRoom);
    const onlineUsers = usePresenceStore((state) => state.onlineUsers);
    const typing = useTypingStore(
        (state) => (state.typingUsers[room.id]?.length ?? 0) > 0,
    );

    const other = room.isDirect
        ? room.members.find((member) => member.id !== currentUserId)
        : undefined;

    const last = room.lastMessage;
    let preview = room.isGroup ? "Say hello to the group" : "Say hello";

    if (last) {
        const author =
            last.sender.id === currentUserId
                ? "You: "
                : room.isGroup
                    ? `${last.sender.username}: `
                    : "";

        preview = last.isDeleted
            ? messagePreview(last)
            : author + messagePreview(last);
    }

    return (
        <li>
            <button
                onClick={() => openRoom(room.id)}
                aria-current={active}
                className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left ${active ? "bg-ground" : "hover:bg-ground/60"}`}
            >
                <Avatar
                    id={other?.id ?? room.id}
                    name={room.name}
                    src={room.avatar}
                    online={!!other && onlineUsers.includes(other.id)}
                    size={44}
                />
                <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold">{room.name}</span>
                        {last && (
                            <span className="shrink-0 text-xs text-muted">
                                {formatListTime(last.createdAt)}
                            </span>
                        )}
                    </span>
                    <span className="flex items-center justify-between gap-2">
                        <span
                            className={`truncate text-sm ${room.unreadCount ? "font-medium" : "text-muted"}`}
                        >
                            {typing ? "Typing…" : preview}
                        </span>
                        {room.unreadCount > 0 && (
                            <span className="min-w-5 shrink-0 rounded-full bg-alert px-1.5 text-center text-xs leading-5 font-semibold text-on-alert">
                                {room.unreadCount > 99 ? "99+" : room.unreadCount}
                                <span className="sr-only"> unread</span>
                            </span>
                        )}
                    </span>
                </span>
            </button>
        </li>
    );
}

export default function Sidebar() {
    const user = useAuthStore((state) => state.user);
    const signOut = useAuthStore((state) => state.signOut);
    const rooms = useRoomStore((state) => state.rooms);
    const loaded = useRoomStore((state) => state.loaded);
    const hasActiveRoom = useRoomStore((state) => !!state.activeRoomId);
    const connected = useSocketStore((state) => state.connected);
    const [query, setQuery] = useState("");
    const [modal, setModal] = useState<"group" | "chat" | null>(null);

    const matches = rooms.filter((room) =>
        room.name.toLowerCase().includes(query.trim().toLowerCase()),
    );

    let notice: string | null = null;

    if (!loaded) {
        notice = "Loading…";
    } else if (rooms.length === 0) {
        notice = "No conversations yet. Start a chat or create a group.";
    } else if (matches.length === 0) {
        notice = `No conversation matches "${query.trim()}"`;
    }

    return (
        <aside
            className={`w-full shrink-0 flex-col border-r border-line bg-panel md:flex md:w-80 ${hasActiveRoom ? "hidden" : "flex"}`}
        >
            <header className="flex items-center justify-between px-4 pt-4">
                <h1 className="text-2xl font-bold tracking-tight text-brand">Orvexa</h1>
                <div className="flex">
                    <NotificationBell />
                    <button
                        onClick={() => setModal("group")}
                        aria-label="New group"
                        title="New group"
                        className="rounded-lg p-2 text-muted hover:bg-ground"
                    >
                        <Users size={20} />
                    </button>
                    <button
                        onClick={() => setModal("chat")}
                        aria-label="New chat"
                        title="New chat"
                        className="rounded-lg p-2 text-muted hover:bg-ground"
                    >
                        <SquarePen size={20} />
                    </button>
                </div>
            </header>

            <div className="p-4 pb-2">
                <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    type="search"
                    placeholder="Search conversations"
                    aria-label="Search conversations"
                    className="w-full rounded-lg bg-ground px-3 py-2 placeholder:text-muted"
                />
            </div>

            <nav aria-label="Conversations" className="flex-1 overflow-y-auto px-2">
                {notice && (
                    <p className="px-6 py-10 text-center text-sm text-muted">{notice}</p>
                )}
                <ul>
                    {matches.map((room) => (
                        <ConversationItem key={room.id} room={room} />
                    ))}
                </ul>
            </nav>

            {user && (
                <footer className="flex items-center gap-3 border-t border-line p-3">
                    <Avatar
                        id={user.id}
                        name={user.username}
                        src={user.avatar}
                        online={connected}
                        size={36}
                    />
                    <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{user.username}</div>
                        <div className="text-sm text-muted" role="status">
                            {connected ? "Online" : "Reconnecting…"}
                        </div>
                    </div>
                    <button
                        onClick={signOut}
                        aria-label="Sign out"
                        title="Sign out"
                        className="rounded-lg p-2 text-muted hover:bg-ground"
                    >
                        <LogOut size={18} />
                    </button>
                </footer>
            )}

            {modal === "group" && <CreateRoomModal onClose={() => setModal(null)} />}
            {modal === "chat" && <NewChatModal onClose={() => setModal(null)} />}
        </aside>
    );
}
