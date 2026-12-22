"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
    ArrowLeftIcon,
    BookmarkSimpleIcon,
    DiamondsFourIcon,
    DotsThreeVerticalIcon,
    FilmReelIcon,
    GitBranchIcon,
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
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../menu";
import { useNow } from "@/hooks/useNow";
import { fade } from "@/lib/motion";
import { presenceOf } from "@/store/presence.store";
import { useTypingStore } from "@/store/typing.store";
import { useSearchStore } from "@/store/search.store";
import { TypingDots, typingLabel } from "./typing";
import { useLivingStore, useRoomDrifts, useRoomRelics } from "@/store/living.store";
import PulseChip from "../living/pulse-chip";

const NO_USERS: string[] = [];

// A finger-sized area around small buttons, without making them look bigger
const touchArea = "pointer-coarse:after:absolute pointer-coarse:after:-inset-x-0.5 pointer-coarse:after:-inset-y-1.5";

export default function RoomHeader({ room }: { room: Conversation }) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const onlineUsers = usePresenceStore((state) => state.onlineUsers);
    const typingIds = useTypingStore((state) => state.typingUsers[room.id] ?? NO_USERS);

    // Re-render now and then so "last seen 5 min ago" stays true
    useNow();
    const openRoom = useRoomStore((state) => state.openRoom);
    const [infoOpen, setInfoOpen] = useState(false);
    const searching = useSearchStore((state) => state.roomId === room.id);
    const driftCount = useRoomDrifts(room.id).length;
    const relicCount = useRoomRelics(room.id).filter((relic) => relic.status !== "ARCHIVED").length;
    const panel = useLivingStore((state) => state.panel[room.id]?.view);
    const showing = (section: "drifts" | "relics") =>
        section === "drifts" ? panel === "drifts" || panel === "drift" : panel === "relics" || panel === "relic";

    function togglePanel(section: "drifts" | "relics") {
        useLivingStore.getState().openPanel(room.id, showing(section) ? null : { view: section });
    }

    function toggleSearch() {
        const search = useSearchStore.getState();

        if (searching) {
            search.close();
        } else {
            search.open(room.id);
        }
    }

    const headerButton = (active: boolean) =>
        `relative flex items-center gap-1 rounded-lg p-2 text-xs font-medium tabular-nums transition-colors hover:bg-muted ${touchArea} ${active ? "bg-muted text-foreground" : "text-muted-foreground"}`;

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

    //
    // Adapts to its own width, not the screen's: next to the chat list or a
    // panel it can be as narrow on a tablet as on a phone
    //
    return (
        <div className="@container border-b pt-[env(safe-area-inset-top)] md:pt-0">
        <header className="flex items-center gap-1 px-3 py-2.5 @xl:gap-3 @xl:px-4">
            <button
                onClick={() => openRoom(null)}
                aria-label="Back to conversations"
                className={`relative -ml-2 rounded-lg p-2 text-muted-foreground hover:bg-muted md:hidden ${touchArea}`}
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

            <div className="ml-2 min-w-0 flex-1 @xl:ml-0">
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

            {!room.isSaved && (
                <>
                    <PulseChip room={room} />
                    <button
                        onClick={() => togglePanel("drifts")}
                        aria-label={`Drifts (${driftCount})`}
                        aria-pressed={showing("drifts")}
                        title="Drifts"
                        className={headerButton(showing("drifts"))}
                    >
                        <GitBranchIcon size={19} />
                        {driftCount > 0 && <span className="@max-md:hidden">{driftCount}</span>}
                    </button>
                    <button
                        onClick={() => togglePanel("relics")}
                        aria-label={`Relics (${relicCount})`}
                        aria-pressed={showing("relics")}
                        title="Relics"
                        className={headerButton(showing("relics"))}
                    >
                        <DiamondsFourIcon size={19} />
                        {relicCount > 0 && <span className="@max-md:hidden">{relicCount}</span>}
                    </button>
                    <button
                        onClick={() => useLivingStore.getState().openReplay(room.id)}
                        aria-label="Replay this room"
                        title="Replay this room"
                        className={`@max-xl:hidden ${headerButton(false)}`}
                    >
                        <FilmReelIcon size={19} />
                    </button>
                </>
            )}

            <button
                onClick={toggleSearch}
                aria-label="Search in this chat"
                aria-pressed={searching}
                title="Search (Ctrl+F)"
                className={`relative rounded-lg p-2 transition-colors hover:bg-muted ${touchArea} ${room.isSaved ? "" : "@max-md:hidden"} ${searching ? "bg-muted text-foreground" : "text-muted-foreground"}`}
            >
                <MagnifyingGlassIcon size={19} />
            </button>

            {room.isGroup && (
                <Button variant="outline" onClick={() => setInfoOpen(true)} className="@max-xl:hidden">
                    <UsersThreeIcon />
                    Group info
                </Button>
            )}

            {/* Where the header is narrow, the less frequent actions wait behind one button */}
            {(!room.isSaved || room.isGroup) && (
                <Menu>
                    <MenuTrigger aria-label="More" className={`relative rounded-lg p-2 text-muted-foreground hover:bg-muted @xl:hidden ${touchArea}`}>
                        <DotsThreeVerticalIcon size={19} weight="bold" />
                    </MenuTrigger>
                    <MenuPopup align="end" className="min-w-44">
                        <MenuItem onClick={toggleSearch}>
                            <MagnifyingGlassIcon />
                            {searching ? "Close search" : "Search in this chat"}
                        </MenuItem>
                        {!room.isSaved && (
                            <MenuItem onClick={() => useLivingStore.getState().openReplay(room.id)}>
                                <FilmReelIcon />
                                Replay this room
                            </MenuItem>
                        )}
                        {room.isGroup && (
                            <MenuItem onClick={() => setInfoOpen(true)}>
                                <UsersThreeIcon />
                                Group info
                            </MenuItem>
                        )}
                    </MenuPopup>
                </Menu>
            )}

            {infoOpen && (
                <GroupInfoModal room={room} onClose={() => setInfoOpen(false)} />
            )}
        </header>
        </div>
    );
}
