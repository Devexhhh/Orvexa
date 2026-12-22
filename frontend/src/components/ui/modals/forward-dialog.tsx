"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { BookmarkSimpleIcon, CheckIcon, MagnifyingGlassIcon, ShareFatIcon } from "@phosphor-icons/react";
import { messagePreview } from "@/lib/chat/preview";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { useRoomStore } from "@/store/room.store";
import { Message } from "@/types/message";
import { SocketEvent } from "@/types/socket";
import Avatar from "../avatar";
import { Button } from "../button";
import { Input } from "../input";
import Modal from "./modal";

const MAX_TARGETS = 10;

//
// Send one message on to other conversations. The server copies the
// original's content, so only its id travels with each forward.
//
export default function ForwardDialog({ message, onClose }: { message: Message; onClose: () => void }) {
    const rooms = useRoomStore((state) => state.rooms);
    const [query, setQuery] = useState("");
    const [picked, setPicked] = useState<string[]>([]);
    const needle = query.trim().toLowerCase();
    const matches = rooms.filter((room) =>
        (room.isSaved ? "saved messages" : room.name).toLowerCase().includes(needle),
    );

    function toggle(roomId: string) {
        setPicked((current) =>
            current.includes(roomId)
                ? current.filter((id) => id !== roomId)
                : current.length < MAX_TARGETS
                    ? [...current, roomId]
                    : current,
        );
    }

    function send() {
        const delivered = picked.filter((roomId) =>
            sendSocketEvent({
                event: SocketEvent.SEND_MESSAGE,
                data: {
                    roomId,
                    clientId: crypto.randomUUID(),
                    forwardOfId: message.id,
                    type: message.type,
                    content: message.content,
                },
            }),
        );

        if (delivered.length === 0) {
            toast.error("You're offline. Try again once you're connected.");
            return;
        }

        const only = rooms.find((room) => room.id === delivered[0]);
        toast.success(
            delivered.length === 1 && only
                ? `Forwarded to ${only.isSaved ? "Saved messages" : only.name}`
                : `Forwarded to ${delivered.length} chats`,
        );
        onClose();
    }

    return (
        <Modal title="Forward message" onClose={onClose}>
            <p className="mb-3 line-clamp-2 rounded-lg border-l-3 border-primary bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                {messagePreview(message)}
            </p>

            <div className="relative mb-2">
                <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search chats"
                    aria-label="Search chats"
                    className="pl-9"
                />
            </div>

            <ul className="-mx-2 max-h-72 overflow-y-auto" aria-label="Chats">
                {matches.map((room) => {
                    const chosen = picked.includes(room.id);

                    return (
                        <li key={room.id}>
                            <button
                                type="button"
                                role="checkbox"
                                aria-checked={chosen}
                                onClick={() => toggle(room.id)}
                                className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted"
                            >
                                {room.isSaved ? (
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                        <BookmarkSimpleIcon size={18} weight="fill" />
                                    </span>
                                ) : (
                                    <Avatar id={room.id} name={room.name} src={room.avatar} group={room.isGroup} size={36} />
                                )}
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-medium">
                                        {room.isSaved ? "Saved messages" : room.name}
                                    </span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                        {room.isSaved ? "Only you" : room.isGroup ? `${room.members.length} members` : "Direct chat"}
                                    </span>
                                </span>
                                <span
                                    aria-hidden
                                    className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors ${chosen ? "border-primary bg-primary text-primary-foreground" : ""}`}
                                >
                                    {chosen && <CheckIcon size={12} weight="bold" />}
                                </span>
                            </button>
                        </li>
                    );
                })}
                {matches.length === 0 && (
                    <li className="px-2 py-6 text-center text-sm text-muted-foreground">No chats match “{query.trim()}”.</li>
                )}
            </ul>

            <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">
                    {picked.length === 0
                        ? `Choose up to ${MAX_TARGETS} chats`
                        : `${picked.length} ${picked.length === 1 ? "chat" : "chats"} chosen`}
                </span>
                <Button onClick={send} disabled={picked.length === 0}>
                    <ShareFatIcon />
                    Forward
                </Button>
            </div>
        </Modal>
    );
}
