"use client";

import { useState } from "react";
import {
    BookmarkSimpleIcon,
    MagnifyingGlassIcon,
    NotePencilIcon,
    UserPlusIcon,
    UsersThreeIcon,
} from "@phosphor-icons/react";
import { messagePreview } from "@/lib/chat/preview";
import { formatListTime } from "@/lib/utils/date";
import { useAuthStore } from "@/store/auth.store";
import { usePresenceStore } from "@/store/presence.store";
import { useRoomStore } from "@/store/room.store";
import { useSocketStore } from "@/store/socket.store";
import { useTypingStore } from "@/store/typing.store";
import { Conversation } from "@/types/conversation";
import Avatar from "../avatar";
import { Button } from "../button";
import Loader from "../loader";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../menu";
import CreateRoomModal from "../modals/create-room-modal";
import NewChatModal from "../modals/new-chat-modal";

const FILTERS = {
    All: () => true,
    Unread: (room: Conversation) => room.unreadCount > 0,
    Groups: (room: Conversation) => room.isGroup,
};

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

    if (room.isSaved) {
        preview = "Notes, links and files for yourself";
    }

    if (last) {
        const author =
            room.isSaved
                ? ""
                : last.sender.id === currentUserId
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
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition-colors ${active ? "bg-card shadow-xs" : "hover:bg-accent"}`}
            >
                {room.isSaved ? (
                    <span className="flex size-[40px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <BookmarkSimpleIcon size={20} weight="fill" />
                    </span>
                ) : (
                    <Avatar
                        id={other?.id ?? room.id}
                        name={room.name}
                        src={room.avatar}
                        online={!!other && onlineUsers.includes(other.id)}
                        group={room.isGroup}
                    />
                )}
                <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold">{room.name}</span>
                        {last && (
                            <span className="shrink-0 text-xs text-muted-foreground">
                                {formatListTime(last.createdAt)}
                            </span>
                        )}
                    </span>
                    <span className="flex items-center justify-between gap-2">
                        <span
                            className={`truncate text-[0.8125rem] ${room.unreadCount ? "font-medium" : "text-muted-foreground"}`}
                        >
                            {typing ? "Typing…" : preview}
                        </span>
                        {room.unreadCount > 0 && (
                            <span className="min-w-5 shrink-0 rounded-full bg-destructive px-1.5 text-center text-xs leading-5 font-semibold text-white">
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
    const rooms = useRoomStore((state) => state.rooms);
    const loaded = useRoomStore((state) => state.loaded);
    const hasActiveRoom = useRoomStore((state) => !!state.activeRoomId);
    const connected = useSocketStore((state) => state.connected);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<keyof typeof FILTERS>("All");
    const [modal, setModal] = useState<"group" | "chat" | null>(null);

    const matches = rooms
        .filter(FILTERS[filter])
        .filter((room) =>
            room.name.toLowerCase().includes(query.trim().toLowerCase()),
        )
        .sort((a, b) => Number(b.isSaved) - Number(a.isSaved));

    let notice: string | null = null;

    if (matches.length === 0) {
        if (query.trim()) {
            notice = `No conversation matches "${query.trim()}"`;
        } else if (filter === "Unread") {
            notice = "You're all caught up.";
        } else {
            notice = "No groups yet. Create one with the pencil button above.";
        }
    }

    return (
        <aside
            className={`min-h-0 w-full flex-1 flex-col md:flex md:w-76 md:flex-none ${hasActiveRoom ? "hidden" : "flex"}`}
        >
            <header className="flex items-center justify-between px-4 pt-4 md:px-3">
                <div>
                    <h1 className="text-lg leading-tight font-bold">Chats</h1>
                    {!connected && (
                        <p role="status" className="text-xs text-muted-foreground">
                            Reconnecting…
                        </p>
                    )}
                </div>
                <Menu>
                    <MenuTrigger
                        render={<Button size="icon" aria-label="New chat or group" />}
                    >
                        <NotePencilIcon weight="bold" />
                    </MenuTrigger>
                    <MenuPopup align="end">
                        <MenuItem onClick={() => setModal("chat")}>
                            <UserPlusIcon />
                            New chat
                        </MenuItem>
                        <MenuItem onClick={() => setModal("group")}>
                            <UsersThreeIcon />
                            New group
                        </MenuItem>
                    </MenuPopup>
                </Menu>
            </header>

            <div className="px-4 pt-3 md:px-3">
                <div className="relative">
                    <MagnifyingGlassIcon
                        size={16}
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
                    />
                    <input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        type="search"
                        placeholder="Search"
                        aria-label="Search conversations"
                        className="w-full rounded-xl bg-accent py-2 pr-3 pl-9 text-sm placeholder:text-muted-foreground"
                    />
                </div>

                <div className="flex gap-1 py-2.5" role="group" aria-label="Filter conversations">
                    {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((name) => (
                        <button
                            key={name}
                            onClick={() => setFilter(name)}
                            aria-pressed={filter === name}
                            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${filter === name ? "bg-foreground text-background" : "text-muted-foreground hover:bg-accent"}`}
                        >
                            {name}
                        </button>
                    ))}
                </div>
            </div>

            <section aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto px-2 pb-2 md:px-1">
                {!loaded ? (
                    <div className="pt-16">
                        <Loader label="Loading chats" />
                    </div>
                ) : (
                    notice && (
                        <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                            {notice}
                        </p>
                    )
                )}
                <ul className="space-y-0.5">
                    {matches.map((room) => (
                        <ConversationItem key={room.id} room={room} />
                    ))}
                </ul>
            </section>

            {modal === "group" && <CreateRoomModal onClose={() => setModal(null)} />}
            {modal === "chat" && <NewChatModal onClose={() => setModal(null)} />}
        </aside>
    );
}
