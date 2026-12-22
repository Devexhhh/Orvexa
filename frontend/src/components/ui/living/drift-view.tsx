"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowUDownLeftIcon, CheckIcon, PencilSimpleIcon, PlayIcon } from "@phosphor-icons/react";
import { apiErrorMessage } from "@/lib/api/client";
import { messagePreview } from "@/lib/chat/preview";
import { personColor } from "@/lib/chat/person-color";
import { timelineKey } from "@/lib/chat/timeline";
import { jumpToMessage } from "@/lib/living/jump";
import { formatTime } from "@/lib/utils/date";
import { getDriftMessages, updateDrift } from "@/services/living.service";
import { useAuthStore } from "@/store/auth.store";
import { useLivingStore } from "@/store/living.store";
import { useMessageStore } from "@/store/message.store";
import { useSocketStore } from "@/store/socket.store";
import { Conversation } from "@/types/conversation";
import { Drift } from "@/types/living";
import { Message } from "@/types/message";
import Avatar from "../avatar";
import { Button } from "../button";
import Loader from "../loader";
import MessageInput from "../chat/message-input";
import MessageList from "../chat/message-list";

const NO_MESSAGES: Message[] = [];

function Participants({ room, ids }: { room: Conversation; ids: string[] }) {
    const people = ids
        .map((id) => room.members.find((member) => member.id === id))
        .filter((member) => !!member);

    return (
        <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
                {people.slice(0, 5).map((person) => (
                    <span key={person.id} className="rounded-full ring-2 ring-sheet">
                        <Avatar id={person.id} name={person.username} src={person.avatar} size={22} />
                    </span>
                ))}
            </div>
            <span className="text-xs text-muted-foreground">
                {people.length === 1 ? "1 person here" : `${people.length} people here`}
            </span>
        </div>
    );
}

export default function DriftView({ room, drift }: { room: Conversation; drift: Drift }) {
    const key = timelineKey(room.id, drift.id);
    const messages = useMessageStore((state) => state.messages[key] ?? NO_MESSAGES);
    const hasMore = useMessageStore((state) => state.hasMore[key] ?? false);
    const connected = useSocketStore((state) => state.connected);
    const currentUserId = useAuthStore((state) => state.user?.id);
    const [loaded, setLoaded] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const [title, setTitle] = useState(drift.title);
    const scrollRef = useRef<HTMLDivElement>(null);
    const atBottomRef = useRef(true);
    const color = personColor(drift.id);
    const canManage =
        drift.creator.id === currentUserId ||
        room.members.find((member) => member.id === currentUserId)?.role === "OWNER";
    const lastId = messages[messages.length - 1]?.id;

    useEffect(() => {
        if (!connected) {
            return;
        }

        getDriftMessages(room.id, drift.id)
            .then((page) => {
                useMessageStore.getState().setMessages(key, page.messages, page.hasMore);
                setLoaded(true);
            })
            .catch(() => toast.error("This Drift could not be loaded", { id: "drift" }));
    }, [room.id, drift.id, key, connected]);

    useLayoutEffect(() => {
        const container = scrollRef.current;

        if (container && atBottomRef.current) {
            container.scrollTop = container.scrollHeight;
        }
    }, [lastId, loaded]);

    async function loadMore() {
        const first = messages[0];

        if (!first) {
            return;
        }

        try {
            const page = await getDriftMessages(room.id, drift.id, first.id);

            useMessageStore.getState().prependMessages(key, page.messages, page.hasMore);
        } catch {
            toast.error("Earlier messages could not be loaded", { id: "drift" });
        }
    }

    async function save(changes: { title?: string; status?: Drift["status"] }) {
        try {
            useLivingStore.getState().upsertDrift(await updateDrift(room.id, drift.id, changes));
            setRenaming(false);
        } catch (error) {
            toast.error(apiErrorMessage(error, "The Drift could not be changed"));
        }
    }

    function showOrigin() {
        if (window.matchMedia("(max-width: 1023px)").matches) {
            useLivingStore.getState().openPanel(room.id, null);
        }

        requestAnimationFrame(() => jumpToMessage(drift.originMessageId));
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="border-b px-4 pt-1 pb-3">
                <div className="flex items-start gap-2.5">
                    <span
                        className={`mt-2.5 size-2.5 shrink-0 rounded-full ${drift.status === "ACTIVE" ? "animate-pulse" : "opacity-50"}`}
                        style={{ background: color, boxShadow: `0 0 12px ${color}` }}
                    />
                    {renaming ? (
                        <form
                            className="flex min-w-0 flex-1 gap-1"
                            onSubmit={(event) => {
                                event.preventDefault();
                                save({ title: title.trim() });
                            }}
                        >
                            <input
                                value={title}
                                onChange={(event) => setTitle(event.target.value)}
                                onKeyDown={(event) => event.key === "Escape" && setRenaming(false)}
                                maxLength={80}
                                autoFocus
                                aria-label="Drift title"
                                className="min-w-0 flex-1 rounded-md bg-muted px-2 font-serif text-2xl italic outline-none"
                            />
                            <Button size="icon-sm" type="submit" aria-label="Save title" disabled={!title.trim()}>
                                <CheckIcon />
                            </Button>
                        </form>
                    ) : (
                        <h3 className="min-w-0 flex-1 font-serif text-2xl leading-tight italic wrap-anywhere">
                            {drift.title}
                            {canManage && (
                                <button
                                    onClick={() => setRenaming(true)}
                                    aria-label="Rename"
                                    title="Rename"
                                    className="ml-1.5 inline-flex rounded p-1 align-middle text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                    <PencilSimpleIcon size={14} />
                                </button>
                            )}
                        </h3>
                    )}
                </div>

                <button
                    onClick={showOrigin}
                    className="mt-2 block w-full rounded-lg border-l-3 bg-muted/60 px-3 py-1.5 text-left text-xs transition-colors hover:bg-muted"
                    style={{ borderColor: color }}
                    title="Show it in the conversation"
                >
                    <span className="text-muted-foreground">
                        Branched from {drift.originMessage.sender.username}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-foreground wrap-anywhere">
                        {messagePreview(drift.originMessage)}
                    </span>
                </button>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <Participants room={room} ids={drift.participantIds} />
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        {drift.returnedCount > 0 && (
                            <span className="flex items-center gap-1">
                                <ArrowUDownLeftIcon size={12} />
                                {drift.returnedCount} sent back
                            </span>
                        )}
                        {canManage && drift.status === "ACTIVE" && (
                            <Button size="xs" variant="outline" onClick={() => save({ status: "SETTLED" })}>
                                Settle
                            </Button>
                        )}
                    </span>
                </div>
            </div>

            <div
                ref={scrollRef}
                onScroll={() => {
                    const element = scrollRef.current!;

                    atBottomRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
                }}
                className="@container relative min-h-0 flex-1 overflow-y-auto px-3 pt-2 pb-3 [overflow-anchor:none]"
            >
                {hasMore && (
                    <button onClick={loadMore} className="mx-auto block rounded-lg px-3 py-1.5 text-sm font-medium text-link">
                        Load earlier messages
                    </button>
                )}

                {!loaded && messages.length === 0 && (
                    <div className="flex h-full items-center justify-center">
                        <Loader label="Loading the Drift" />
                    </div>
                )}

                {loaded && messages.length === 0 && (
                    <div className="flex h-full flex-col items-center justify-center px-6 text-center text-sm text-muted-foreground">
                        <p className="font-serif text-xl text-foreground italic">A new direction</p>
                        <p className="mt-1">
                            Write the first message of this Drift. When something here is worth
                            sharing, use Return to source in its menu.
                        </p>
                        <p className="mt-3 text-xs">Started by {drift.creator.username} at {formatTime(drift.createdAt)}</p>
                    </div>
                )}

                <MessageList room={room} messages={messages} onMediaLoad={() => undefined} />
            </div>

            {drift.status === "ACTIVE" ? (
                <MessageInput roomId={room.id} driftId={drift.id} placeholder={`Write in ${drift.title}`} />
            ) : (
                <div className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground">
                    This Drift is settled.
                    {canManage && (
                        <Button size="sm" variant="outline" onClick={() => save({ status: "ACTIVE" })}>
                            <PlayIcon />
                            Reopen
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
