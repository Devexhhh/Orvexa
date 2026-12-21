"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
    ArrowLeftIcon,
    BookmarkSimpleIcon,
    MagnifyingGlassIcon,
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
import { useNow } from "@/hooks/useNow";
import { fade } from "@/lib/motion";
import { presenceOf } from "@/store/presence.store";
import { useTypingStore } from "@/store/typing.store";
import { useSearchStore } from "@/store/search.store";
import { TypingDots, typingLabel } from "./typing";

const NO_USERS: string[] = [];

export default function RoomHeader({ room }: { room: Conversation }) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const onlineUsers = usePresenceStore((state) => state.onlineUsers);
    const typingIds = useTypingStore((state) => state.typingUsers[room.id] ?? NO_USERS);

    // Re-render now and then so "last seen 5 min ago" stays true
    useNow();
    const openRoom = useRoomStore((state) => state.openRoom);
    const [infoOpen, setInfoOpen] = useState(false);
    const searching = useSearchStore((state) => state.roomId === room.id);

    const other = room.isDirect
        ? room.members.find((member) => member.id !== currentUserId)
        : undefined;
    const otherStatus = usePresenceStore((state) => presenceOf(state, other?.id));
    const otherOnline = otherStatus !== "offline";
    const typists = typingIds
        .map((id) => room.members.find((member) => member.id === id))
        .filter((member) => !!member);

    let subtitle: string;

    if (room.isSaved) {
        subtitle = "Only you can see these";
    } else if (other) {
        subtitle =
            otherStatus === "online"
                ? "Online"
                : otherStatus === "away"
                    ? "Away"
                    : formatLastSeen(other.lastSeen);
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
                    away={otherStatus === "away"}
                    group={room.isGroup}
                    size={36}
                />
            )}

            <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm leading-tight font-semibold">{room.name}</h2>
                <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                        key={typists.length > 0 ? "typing" : subtitle}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={fade}
                        className={`flex items-center gap-1.5 truncate text-xs ${typists.length > 0 ? "text-link" : otherStatus === "online" ? "text-online" : "text-muted-foreground"}`}
                    >
                        {typists.length > 0 ? (
                            <>
                                <TypingDots />
                                {room.isGroup ? typingLabel(typists) : "typing"}
                            </>
                        ) : (
                            subtitle
                        )}
                    </motion.p>
                </AnimatePresence>
            </div>

            <button
                onClick={() => {
                    const search = useSearchStore.getState();

                    if (searching) {
                        search.close();
                    } else {
                        search.open(room.id);
                    }
                }}
                aria-label="Search in this chat"
                aria-pressed={searching}
                title="Search (Ctrl+F)"
                className={`rounded-lg p-2 transition-colors hover:bg-muted ${searching ? "bg-muted text-foreground" : "text-muted-foreground"}`}
            >
                <MagnifyingGlassIcon size={19} />
            </button>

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
