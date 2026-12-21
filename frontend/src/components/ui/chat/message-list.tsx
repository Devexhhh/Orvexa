"use client";

import { formatMessageDate } from "@/lib/utils/date";
import { useAuthStore } from "@/store/auth.store";
import { Conversation } from "@/types/conversation";
import { Message } from "@/types/message";
import MessageItem from "./message-item";

const GROUPING_WINDOW_MS = 5 * 60 * 1000;

interface MessageListProps {
    room: Conversation;
    messages: Message[];
    onMediaLoad: () => void;
}

export default function MessageList({
    room,
    messages,
    onMediaLoad,
}: MessageListProps) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const lastOwnId = messages.findLast(
        (message) => message.senderId === currentUserId && !message.isDeleted,
    )?.id;

    return (
        <ol>
            {messages.map((message, index) => {
                const previous = messages[index - 1];
                const day = formatMessageDate(message.createdAt);
                const isNewDay =
                    !previous || formatMessageDate(previous.createdAt) !== day;

                //
                // Consecutive messages from one person read as one block
                //
                const startsBlock =
                    isNewDay ||
                    previous.senderId !== message.senderId ||
                    new Date(message.createdAt).getTime() -
                    new Date(previous.createdAt).getTime() >
                    GROUPING_WINDOW_MS;

                return (
                    <li key={message.clientId ?? message.id} data-message-id={message.id}>
                        {isNewDay && (
                            <div className="my-5 text-center text-sm text-muted-foreground">{day}</div>
                        )}
                        <MessageItem
                            room={room}
                            message={message}
                            startsBlock={startsBlock}
                            showStatus={message.id === lastOwnId}
                            onMediaLoad={onMediaLoad}
                        />
                    </li>
                );
            })}
        </ol>
    );
}
