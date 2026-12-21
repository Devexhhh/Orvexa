"use client";

import { useState } from "react";
import {
    ArrowLeftIcon,
    BookmarkSimpleIcon,
    UsersThreeIcon,
} from "@phosphor-icons/react";
import { formatLastSeen } from "@/lib/utils/date";
import { useAuthStore } from "@/store/auth.store";
import { usePresenceStore } from "@/store/presence.store";
import { useRoomStore } from "@/store/room.store";
import { Conversation } from "@/types/conversation";
import Avatar from "../avatar";
import { Button } from "../button";
import GroupInfoModal from "../modals/group-info-modal";

export default function RoomHeader({ room }: { room: Conversation }) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const onlineUsers = usePresenceStore((state) => state.onlineUsers);
    const openRoom = useRoomStore((state) => state.openRoom);
    const [infoOpen, setInfoOpen] = useState(false);

    const other = room.isDirect
        ? room.members.find((member) => member.id !== currentUserId)
        : undefined;
    const otherOnline = !!other && onlineUsers.includes(other.id);

    let subtitle: string;

    if (room.isSaved) {
        subtitle = "Only you can see these";
    } else if (other) {
        subtitle = otherOnline ? "Online" : formatLastSeen(other.lastSeen);
    } else {
        const onlineCount = room.members.filter((member) =>
            onlineUsers.includes(member.id),
        ).length;

        subtitle = `${room.members.length} ${room.members.length === 1 ? "member" : "members"}, ${onlineCount} online`;
    }

    return (
        <header className="flex items-center gap-3 border-b px-4 py-2.5">
            <button
                onClick={() => openRoom(null)}
                aria-label="Back to conversations"
                className="-ml-2 rounded-lg p-2 text-muted-foreground hover:bg-muted md:hidden"
            >
                <ArrowLeftIcon size={20} />
            </button>

            {room.isSaved ? (
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <BookmarkSimpleIcon size={18} weight="fill" />
                </span>
            ) : (
                <Avatar
                    id={other?.id ?? room.id}
                    name={room.name}
                    src={room.avatar}
                    online={otherOnline}
                    group={room.isGroup}
                    size={36}
                />
            )}

            <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm leading-tight font-semibold">{room.name}</h2>
                <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
            </div>

            {room.isGroup && (
                <Button variant="outline" onClick={() => setInfoOpen(true)}>
                    <UsersThreeIcon />
                    Group info
                </Button>
            )}

            {infoOpen && (
                <GroupInfoModal room={room} onClose={() => setInfoOpen(false)} />
            )}
        </header>
    );
}
