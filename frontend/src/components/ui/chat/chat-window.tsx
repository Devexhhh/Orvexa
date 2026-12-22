"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { usePageVisible } from "@/hooks/usePageVisible";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { getMessages } from "@/services/message.service";
import { useSearchStore } from "@/store/search.store";
import { useAuthStore } from "@/store/auth.store";
import { useMessageStore } from "@/store/message.store";
import { useNotificationStore } from "@/store/notification.store";
import { useRoomStore } from "@/store/room.store";
import { useSocketStore } from "@/store/socket.store";
import { useTypingStore } from "@/store/typing.store";
import { Conversation } from "@/types/conversation";
import { Message } from "@/types/message";
import { SocketEvent } from "@/types/socket";
import Loader from "../loader";
import MessageInput from "./message-input";
import MessageList from "./message-list";
import RoomHeader from "./room-header";
import ChatBackdrop from "./chat-backdrop";
import ChatSearch, { CHAT_SEARCH_INPUT_ID } from "./chat-search";
import { TypingBubble, typingLabel } from "./typing";
import { AnimatePresence, motion } from "motion/react";
import { spring } from "@/lib/motion";
import { useLivingRoom } from "@/hooks/useLivingRoom";
import { usePulseEnabled } from "@/lib/living/pulse-pref";
import PulseField from "../living/pulse-field";
import RelicShelf from "../living/relic-shelf";

const NO_MESSAGES: Message[] = [];
const NO_USERS: string[] = [];

//
// Mounted with key={room.id}, so all local state is per room
//
export default function ChatWindow({ room }: { room: Conversation }) {
    const roomId = room.id;
    const pulseEnabled = usePulseEnabled();

    // Drifts, Relics and Pulse belong to shared rooms, not Saved messages
    useLivingRoom(roomId, !room.isSaved);
    const currentUserId = useAuthStore((state) => state.user?.id);
    const connected = useSocketStore((state) => state.connected);
    const pageVisible = usePageVisible();
    const messages = useMessageStore(
        (state) => state.messages[roomId] ?? NO_MESSAGES,
    );
    const hasMore = useMessageStore((state) => state.hasMore[roomId] ?? false);
    const typingUserIds = useTypingStore(
        (state) => state.typingUsers[roomId] ?? NO_USERS,
    );

    const [loaded, setLoaded] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const scrollRef = useRef<HTMLDivElement>(null);
    const searchOpen = useSearchStore((state) => state.roomId === roomId);
    const searchQuery = useSearchStore((state) => (state.roomId === roomId ? state.query.trim() : ""));
    const activeMatch = useSearchStore((state) =>
        state.roomId === roomId ? state.matches[state.index] : undefined,
    );
    const headerRef = useRef<HTMLDivElement>(null);
    const footerRef = useRef<HTMLDivElement>(null);
    const [insets, setInsets] = useState({ top: 0, bottom: 0 });
    const loadedRef = useRef(false);
    const atBottomRef = useRef(true);
    const previousRef = useRef<{ firstId?: string; lastId?: string; height: number }>({
        height: 0,
    });

    const firstId = messages[0]?.id;
    const lastMessage = messages[messages.length - 1];
    const lastId = lastMessage?.id;

    //
    // Load the newest page on open, and again after a reconnect
    //
    useEffect(() => {
        if (!connected && loadedRef.current) {
            return;
        }

        getMessages(roomId)
            .then((page) => {
                const store = useMessageStore.getState();

                store.setMessages(roomId, page.messages, page.hasMore);
                store.setSaved(page.savedIds, true);
                loadedRef.current = true;
                setLoaded(true);
            })
            .catch(() => toast.error("Messages could not be loaded", { id: "load" }));
    }, [roomId, connected]);

    //
    // Mark as read while the user is actually looking at the room
    //
    useEffect(() => {
        if (!connected || !pageVisible || !loaded) {
            return;
        }

        sendSocketEvent({
            event: SocketEvent.ROOM_MESSAGE_SEEN,
            data: { roomId },
        });
        useRoomStore.getState().clearUnread(roomId);
        useNotificationStore.getState().markRoomRead(roomId);
    }, [roomId, connected, pageVisible, loaded, lastId]);

    //
    // Stay at the newest message unless the user scrolled up to read;
    // keep the view still when older messages are added above it
    //
    useLayoutEffect(() => {
        const container = scrollRef.current!;
        const previous = previousRef.current;
        const onlyOlderAdded =
            previous.lastId === lastId && previous.firstId !== firstId;

        if (onlyOlderAdded && !atBottomRef.current) {
            container.scrollTop += container.scrollHeight - previous.height;
        } else if (atBottomRef.current || lastMessage?.senderId === currentUserId) {
            container.scrollTop = container.scrollHeight;
        }

        previousRef.current = {
            firstId,
            lastId,
            height: container.scrollHeight,
        };
    }, [firstId, lastId, lastMessage?.senderId, currentUserId]);

    //
    // Messages scroll under the glass header and composer; pad the list by
    // their height so the first and last messages can still be read
    //
    useLayoutEffect(() => {
        const header = headerRef.current!;
        const footer = footerRef.current!;
        const observer = new ResizeObserver(() =>
            setInsets({ top: header.offsetHeight, bottom: footer.offsetHeight }),
        );

        observer.observe(header);
        observer.observe(footer);

        // Opening the on-screen keyboard or turning the phone keeps the newest message in view
        const container = scrollRef.current!;
        const resized = new ResizeObserver(() => {
            if (atBottomRef.current) {
                container.scrollTop = container.scrollHeight;
            }
        });

        resized.observe(container);

        return () => {
            observer.disconnect();
            resized.disconnect();
        };
    }, []);

    // A taller composer (a reply, more lines) must not hide the newest message
    useLayoutEffect(() => {
        const container = scrollRef.current;

        if (container && atBottomRef.current) {
            container.scrollTop = container.scrollHeight;
        }
    }, [insets]);

    // The typing bubble must not appear below the fold
    useLayoutEffect(() => {
        const container = scrollRef.current;

        if (container && atBottomRef.current) {
            container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
        }
    }, [typingUserIds.length]);

    // Leaving the chat closes its search
    useEffect(() => () => useSearchStore.getState().close(), [roomId]);

    // Ctrl+F / Cmd+F searches this chat instead of the page
    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
                event.preventDefault();
                useSearchStore.getState().open(roomId);

                const input = document.getElementById(CHAT_SEARCH_INPUT_ID) as HTMLInputElement | null;

                input?.focus();
                input?.select();
            }
        }

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);
    }, [roomId]);

    //
    // Go to the current match, loading older pages until it is on screen
    //
    useEffect(() => {
        if (!activeMatch) {
            return;
        }

        let cancelled = false;

        async function reveal() {
            for (let page = 0; page < 100; page++) {
                const store = useMessageStore.getState();
                const loaded = store.messages[roomId] ?? [];

                if (loaded.some((message) => message.id === activeMatch)) {
                    break;
                }

                if (!store.hasMore[roomId] || !loaded[0]) {
                    return;
                }

                const older = await getMessages(roomId, loaded[0].id);

                if (cancelled) {
                    return;
                }

                store.prependMessages(roomId, older.messages, older.hasMore);
                store.setSaved(older.savedIds, true);
            }

            // Wait for the newly loaded messages to be laid out
            requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                    const row = scrollRef.current?.querySelector<HTMLElement>(
                        `[data-message-id="${activeMatch}"]`,
                    );

                    if (cancelled || !row) {
                        return;
                    }

                    row.scrollIntoView({ block: "center", behavior: "smooth" });
                    row.classList.remove("search-flash");
                    void row.offsetWidth;
                    row.classList.add("search-flash");
                }),
            );
        }

        reveal().catch(() => toast.error("That message could not be loaded", { id: "search" }));

        return () => {
            cancelled = true;
        };
    }, [activeMatch, roomId]);

    //
    // Highlight matches inside message text, without touching the DOM
    // (CSS Custom Highlight API; browsers without it just skip this)
    //
    useEffect(() => {
        if (typeof CSS === "undefined" || !("highlights" in CSS)) {
            return;
        }

        CSS.highlights.delete("chat-search");
        CSS.highlights.delete("chat-search-active");

        const root = scrollRef.current;

        if (!root || !searchQuery) {
            return;
        }

        const needle = searchQuery.toLowerCase();
        const all: Range[] = [];
        const current: Range[] = [];

        for (const block of root.querySelectorAll("[data-search-text]")) {
            const isActive = block.closest("[data-message-id]")?.getAttribute("data-message-id") === activeMatch;
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);

            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                const text = node.textContent?.toLowerCase() ?? "";

                for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + needle.length)) {
                    const range = new Range();

                    range.setStart(node, at);
                    range.setEnd(node, at + needle.length);
                    (isActive ? current : all).push(range);
                }
            }
        }

        CSS.highlights.set("chat-search", new Highlight(...all));
        CSS.highlights.set("chat-search-active", new Highlight(...current));

        return () => {
            CSS.highlights.delete("chat-search");
            CSS.highlights.delete("chat-search-active");
        };
    }, [searchQuery, activeMatch, messages]);

    function keepAtBottom() {
        if (atBottomRef.current && scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }

    async function loadMore() {
        if (loadingMore || !hasMore || !firstId) {
            return;
        }

        setLoadingMore(true);

        try {
            const page = await getMessages(roomId, firstId);

            const store = useMessageStore.getState();

            store.prependMessages(roomId, page.messages, page.hasMore);
            store.setSaved(page.savedIds, true);
        } catch {
            toast.error("Earlier messages could not be loaded", { id: "load" });
        } finally {
            setLoadingMore(false);
        }
    }

    function handleScroll() {
        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current!;

        atBottomRef.current = scrollHeight - scrollTop - clientHeight < 80;

        if (scrollTop < 100 && !atBottomRef.current) {
            loadMore();
        }
    }

    const typists = typingUserIds
        .map((userId) => room.members.find((member) => member.id === userId))
        .filter((member) => !!member);

    return (
        <motion.main
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
            className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-sheet/80 backdrop-blur-2xl md:my-2 md:mr-2 md:rounded-2xl md:border">
            <ChatBackdrop />
            {pulseEnabled && !room.isSaved && <PulseField room={room} />}

            <div
                ref={headerRef}
                className="absolute inset-x-0 top-0 z-10 bg-sheet/55 backdrop-blur-xl backdrop-saturate-150"
            >
                <RoomHeader room={room} />
                {!room.isSaved && <RelicShelf roomId={roomId} />}
                <AnimatePresence initial={false}>
                    {searchOpen && <ChatSearch key="search" roomId={roomId} />}
                </AnimatePresence>
            </div>

            <div
                ref={scrollRef}
                onScroll={handleScroll}
                // Scroll position is kept by the layout effect above
                className="@container relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 [overflow-anchor:none] sm:px-4"
                style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 4 }}
            >
                {hasMore && (
                    <button
                        onClick={loadMore}
                        disabled={loadingMore}
                        className="mx-auto block rounded-lg px-3 py-1.5 text-sm font-medium text-link"
                    >
                        {loadingMore ? "Loading…" : "Load earlier messages"}
                    </button>
                )}

                {messages.length === 0 && (
                    <div className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
                        {!loaded && <Loader label="Loading messages" />}
                        {loaded && !room.isSaved && "No messages yet. Write the first one."}
                        {loaded && room.isSaved && (
                            <p className="max-w-xs">
                                Keep notes, links and files here. To save a message from another
                                chat, use its bookmark button.
                            </p>
                        )}
                    </div>
                )}

                {/* On very wide screens, both sides of the conversation stay near each other */}
                <div className="mx-auto w-full max-w-6xl">
                    <MessageList room={room} messages={messages} onMediaLoad={keepAtBottom} />

                    <AnimatePresence>
                        {typists.length > 0 && <TypingBubble key="typing" typists={typists} />}
                    </AnimatePresence>
                </div>
            </div>

            <div ref={footerRef} className="absolute inset-x-0 bottom-0 z-10 mx-auto max-w-[73.5rem]">
                {/* Screen readers still hear who is typing */}
                <p className="sr-only" aria-live="polite">
                    {typists.length > 0 ? typingLabel(typists) : ""}
                </p>

                <MessageInput roomId={roomId} />
            </div>
        </motion.main>
    );
}
