"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { usePageVisible } from "@/hooks/usePageVisible";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { getMessages } from "@/services/message.service";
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

const NO_MESSAGES: Message[] = [];
const NO_USERS: string[] = [];

//
// Mounted with key={room.id}, so all local state is per room
//
export default function ChatWindow({ room }: { room: Conversation }) {
    const roomId = room.id;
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
                useMessageStore
                    .getState()
                    .setMessages(roomId, page.messages, page.hasMore);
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

            useMessageStore
                .getState()
                .prependMessages(roomId, page.messages, page.hasMore);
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

    const typingNames = typingUserIds.map(
        (userId) =>
            room.members.find((member) => member.id === userId)?.username ?? "Someone",
    );

    return (
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-sheet md:my-2 md:mr-2 md:rounded-2xl md:border">
            <RoomHeader room={room} />

            <div
                ref={scrollRef}
                onScroll={handleScroll}
                // Scroll position is kept by the layout effect above
                className="dotted min-h-0 flex-1 overflow-y-auto px-4 py-2 [overflow-anchor:none]"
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

                <MessageList room={room} messages={messages} onMediaLoad={keepAtBottom} />
            </div>

            <p className="h-5 shrink-0 truncate px-5 text-xs text-muted-foreground" aria-live="polite">
                {typingNames.length > 0 &&
                    (typingNames.length > 3
                        ? "Several people are typing…"
                        : `${typingNames.join(", ")} ${typingNames.length === 1 ? "is" : "are"} typing…`)}
            </p>

            <MessageInput roomId={roomId} />
        </main>
    );
}
