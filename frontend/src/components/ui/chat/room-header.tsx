"use client";

import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { formatLastSeen } from "@/lib/utils/date";
import { useAuthStore } from "@/store/auth.store";
import { usePresenceStore } from "@/store/presence.store";
import { useRoomStore } from "@/store/room.store";
import { Conversation } from "@/types/conversation";
import Avatar from "../avatar";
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

    if (other) {
        subtitle = otherOnline ? "Online" : formatLastSeen(other.lastSeen);
    } else {
        const onlineCount = room.members.filter((member) =>
            onlineUsers.includes(member.id),
        ).length;

        subtitle = `${room.members.length} ${room.members.length === 1 ? "member" : "members"}, ${onlineCount} online`;
    }

    return (
        <header className="flex items-center gap-3 border-b border-line bg-panel px-4 py-3">
            <button
                onClick={() => openRoom(null)}
                aria-label="Back to conversations"
                className="-ml-2 rounded-lg p-2 text-muted hover:bg-ground md:hidden"
            >
                <ArrowLeft size={20} />
            </button>

            <Avatar
                id={other?.id ?? room.id}
                name={room.name}
                src={room.avatar}
                online={otherOnline}
            />

            <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg leading-tight font-semibold">{room.name}</h2>
                <p className="truncate text-sm text-muted">{subtitle}</p>
            </div>

            {room.isGroup && (
                <button
                    onClick={() => setInfoOpen(true)}
                    className="rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-ground"
                >
                    Group info
                </button>
            )}

            {infoOpen && (
                <GroupInfoModal room={room} onClose={() => setInfoOpen(false)} />
            )}
        </header>
    );
}
