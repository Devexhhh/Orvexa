import { create } from "zustand";
import { PublicProfile } from "@/services/user.service";
import { Message, ReplyPreview } from "@/types/message";
import { timelineKey } from "@/lib/chat/timeline";

interface MessageState {
    messages: Record<string, Message[]>;
    hasMore: Record<string, boolean>;

    // Messages (by id) the user keeps a copy of in Saved messages
    saved: Record<string, boolean>;

    setMessages: (roomId: string, messages: Message[], hasMore: boolean) => void;
    prependMessages: (roomId: string, messages: Message[], hasMore: boolean) => void;
    addMessage: (message: Message) => void;
    receiveMessage: (message: Message) => void;
    patchMessage: (roomId: string, messageId: string, patch: Partial<Message>) => void;
    editMessage: (roomId: string, messageId: string, content: string) => void;
    deleteMessage: (roomId: string, messageId: string, content: string) => void;
    updateSender: (profile: PublicProfile) => void;
    markRoomRead: (roomId: string, userId: string) => void;
    failPending: (clientId?: string) => void;
    removeRoom: (roomId: string) => void;
    setSaved: (messageIds: string[], saved: boolean) => void;
    removeMessage: (roomId: string, messageId: string) => void;
    reset: () => void;
}

export const useMessageStore = create<MessageState>((set) => {
    //
    // Apply `update` to one room's messages
    //
    const updateRoom = (
        roomId: string,
        update: (messages: Message[]) => Message[],
    ) =>
        set((state) => ({
            messages: {
                ...state.messages,
                [roomId]: update(state.messages[roomId] || []),
            },
        }));

    //
    // Patch a message, and the copies of it quoted in replies
    //
    const updateMessageAndQuotes = (
        roomId: string,
        messageId: string,
        patch: Partial<Message>,
        quotePatch: Partial<ReplyPreview>,
    ) =>
        updateRoom(roomId, (messages) =>
            messages.map((message) => {
                if (message.id === messageId) {
                    return { ...message, ...patch };
                }

                return message.replyTo?.id === messageId
                    ? { ...message, replyTo: { ...message.replyTo, ...quotePatch } }
                    : message;
            }),
        );

    return {
        messages: {},
        saved: {},
        hasMore: {},

        //
        // Replace with the latest page from the server, keeping messages
        // that are still being sent or arrived while the page was loading
        //
        setMessages: (roomId, messages, hasMore) =>
            set((state) => {
                const ids = new Set(messages.map((message) => message.id));
                const newest = messages[messages.length - 1]?.createdAt ?? "";

                const keep = (state.messages[roomId] || []).filter(
                    (message) =>
                        !ids.has(message.id) &&
                        (message.pending || message.createdAt > newest),
                );

                return {
                    messages: {
                        ...state.messages,
                        [roomId]: [...messages, ...keep],
                    },
                    hasMore: { ...state.hasMore, [roomId]: hasMore },
                };
            }),

        prependMessages: (roomId, older, hasMore) =>
            set((state) => {
                const existing = state.messages[roomId] || [];
                const ids = new Set(existing.map((message) => message.id));

                return {
                    messages: {
                        ...state.messages,
                        [roomId]: [
                            ...older.filter((message) => !ids.has(message.id)),
                            ...existing,
                        ],
                    },
                    hasMore: { ...state.hasMore, [roomId]: hasMore },
                };
            }),

        addMessage: (message) =>
            updateRoom(timelineKey(message.roomId, message.driftId), (messages) => [...messages, message]),

        //
        // A saved message from the server. If we sent it, it replaces
        // the pending copy with the same clientId.
        //
        receiveMessage: (incoming) =>
            updateRoom(timelineKey(incoming.roomId, incoming.driftId), (messages) => {
                if (messages.some((message) => message.id === incoming.id)) {
                    return messages;
                }

                const isPendingCopy = (message: Message) =>
                    !!message.pending && message.clientId === incoming.clientId;

                return messages.some(isPendingCopy)
                    ? messages.map((message) =>
                        isPendingCopy(message) ? incoming : message,
                    )
                    : [...messages, incoming];
            }),

        patchMessage: (roomId, messageId, patch) =>
            updateRoom(roomId, (messages) =>
                messages.map((message) =>
                    message.id === messageId ? { ...message, ...patch } : message,
                ),
            ),

        editMessage: (roomId, messageId, content) =>
            updateMessageAndQuotes(
                roomId,
                messageId,
                { content, isEdited: true },
                { content },
            ),

        deleteMessage: (roomId, messageId, content) =>
            updateMessageAndQuotes(
                roomId,
                messageId,
                { content, isDeleted: true, fileUrl: null, reactions: [] },
                { content, isDeleted: true },
            ),

        updateSender: (profile) =>
            set((state) => ({
                messages: Object.fromEntries(
                    Object.entries(state.messages).map(([roomId, messages]) => [
                        roomId,
                        messages.map((message) => ({
                            ...message,
                            sender:
                                message.senderId === profile.id
                                    ? profile
                                    : message.sender,
                            replyTo:
                                message.replyTo?.sender.id === profile.id
                                    ? { ...message.replyTo, sender: profile }
                                    : message.replyTo,
                        })),
                    ]),
                ),
            })),

        markRoomRead: (roomId, userId) =>
            updateRoom(roomId, (messages) =>
                messages.map((message) =>
                    message.senderId === userId || message.readBy.includes(userId)
                        ? message
                        : { ...message, readBy: [...message.readBy, userId] },
                ),
            ),

        //
        // One message, or (connection lost) everything still sending
        //
        failPending: (clientId) =>
            set((state) => ({
                messages: Object.fromEntries(
                    Object.entries(state.messages).map(([roomId, messages]) => [
                        roomId,
                        messages.map((message) =>
                            message.pending === "sending" &&
                                (!clientId || message.clientId === clientId)
                                ? { ...message, pending: "failed" as const }
                                : message,
                        ),
                    ]),
                ),
            })),

        removeRoom: (roomId) =>
            set((state) => {
                const messages = { ...state.messages };
                delete messages[roomId];

                return { messages };
            }),

        setSaved: (messageIds, saved) =>
            set((state) => {
                const next = { ...state.saved };

                for (const id of messageIds) {
                    if (saved) {
                        next[id] = true;
                    } else {
                        delete next[id];
                    }
                }

                return { saved: next };
            }),

        removeMessage: (roomId, messageId) =>
            updateRoom(roomId, (messages) =>
                messages.filter((message) => message.id !== messageId),
            ),

        reset: () => set({ messages: {}, hasMore: {}, saved: {} }),
    };
});
