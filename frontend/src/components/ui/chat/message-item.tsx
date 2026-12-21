"use client";

import { useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import {
    ArrowBendUpLeftIcon,
    BookmarkSimpleIcon,
    FileTextIcon,
    PencilSimpleIcon,
    SmileyIcon,
    TrashIcon,
} from "@phosphor-icons/react";
import { personColor } from "@/lib/chat/person-color";
import { messagePreview } from "@/lib/chat/preview";
import { retryMessage, sendMessage } from "@/lib/chat/send-message";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { formatTime } from "@/lib/utils/date";
import { formatFileSize } from "@/lib/utils/file";
import { useAuthStore } from "@/store/auth.store";
import { useComposerStore } from "@/store/composer.store";
import { useSavedRoomId } from "@/store/room.store";
import { Conversation } from "@/types/conversation";
import { Message } from "@/types/message";
import { SocketEvent } from "@/types/socket";
import Avatar from "../avatar";
import ConfirmDialog from "../modals/confirm-dialog";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🎉"];
//
// Punctuation after a link belongs to the sentence, not the link
//
const URL_PATTERN = /(https?:\/\/[^\s]*[^\s.,;:!?'")\]])/;

function sendOrWarn(event: SocketEvent, data: object) {
    const sent = sendSocketEvent({ event, data });

    if (!sent) {
        toast.error("You're offline. Try again once you're reconnected.");
    }

    return sent;
}

function TextWithLinks({ text }: { text: string }) {
    return text.split(URL_PATTERN).map((part, index) =>
        index % 2 === 1 ? (
            <a
                key={index}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
            >
                {part}
            </a>
        ) : (
            part
        ),
    );
}

//
// A file sent without a caption has its own name as content
//
function Caption({ message }: { message: Message }) {
    if (message.content === message.fileName) {
        return null;
    }

    return (
        <p className="mt-1 wrap-anywhere whitespace-pre-wrap">
            <TextWithLinks text={message.content} />
        </p>
    );
}

function MessageBody({
    message,
    onMediaLoad,
}: {
    message: Message;
    onMediaLoad: () => void;
}) {
    if (message.isDeleted) {
        return <p className="italic opacity-75">{message.content}</p>;
    }

    if (message.type === "IMAGE" && message.fileUrl) {
        return (
            <>
                <a href={message.fileUrl} target="_blank" rel="noopener noreferrer">
                    <Image
                        src={message.fileUrl}
                        alt={message.fileName || "Photo"}
                        width={320}
                        height={240}
                        unoptimized
                        onLoad={onMediaLoad}
                        className="my-1 h-auto max-h-80 w-auto max-w-full rounded-lg"
                    />
                </a>
                <Caption message={message} />
            </>
        );
    }

    if (message.type === "FILE" && message.fileUrl) {
        return (
            <>
                <a
                    href={message.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="my-1 flex items-center gap-3"
                >
                    <FileTextIcon size={30} weight="duotone" className="shrink-0" />
                    <span className="min-w-0">
                        <span className="block truncate font-medium underline">
                            {message.fileName}
                        </span>
                        {!!message.fileSize && (
                            <span className="text-sm opacity-75">
                                {formatFileSize(message.fileSize)}
                            </span>
                        )}
                    </span>
                </a>
                <Caption message={message} />
            </>
        );
    }

    return (
        <p className="wrap-anywhere whitespace-pre-wrap">
            <TextWithLinks text={message.content} />
        </p>
    );
}

function EditForm({ message, onDone }: { message: Message; onDone: () => void }) {
    const [text, setText] = useState(message.content);

    function save() {
        const content = text.trim();

        if (!content || content === message.content) {
            onDone();
            return;
        }

        const { roomId, id: messageId } = message;

        if (sendOrWarn(SocketEvent.EDIT_MESSAGE, { roomId, messageId, content })) {
            onDone();
        }
    }

    return (
        <div className="w-72 max-w-full py-1">
            <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === "Escape") {
                        onDone();
                    } else if (
                        event.key === "Enter" &&
                        !event.shiftKey &&
                        !event.nativeEvent.isComposing
                    ) {
                        event.preventDefault();
                        save();
                    }
                }}
                aria-label="Edit message"
                maxLength={4000}
                autoFocus
                className="field-sizing-content max-h-60 w-full resize-none rounded-lg bg-card px-3 py-2 text-foreground"
            />
            <div className="mt-1 flex gap-4 text-sm font-medium">
                <button onClick={save}>Save</button>
                <button onClick={onDone}>Cancel</button>
            </div>
        </div>
    );
}

function StatusLine({ room, message }: { room: Conversation; message: Message }) {
    if (message.pending === "sending") {
        return <>Sending…</>;
    }

    const readers = message.readBy.length;

    if (readers === 0) {
        return <>Sent</>;
    }

    if (!room.isGroup) {
        return <>Seen</>;
    }

    return (
        <>{readers >= room.members.length - 1 ? "Seen by everyone" : `Seen by ${readers}`}</>
    );
}

interface MessageItemProps {
    room: Conversation;
    message: Message;
    startsBlock: boolean;
    showStatus: boolean;
    onMediaLoad: () => void;
}

export default function MessageItem({
    room,
    message,
    startsBlock,
    showStatus,
    onMediaLoad,
}: MessageItemProps) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const setReplyingTo = useComposerStore((state) => state.setReplyingTo);
    const [editing, setEditing] = useState(false);
    //
    // Touch screens have no hover: tapping a message shows its actions
    //
    const [tapped, setTapped] = useState(false);
    const [picking, setPicking] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);

    const savedRoomId = useSavedRoomId();
    const { id: messageId, roomId } = message;
    const isOwn = message.senderId === currentUserId;
    const canAct = !message.isDeleted && !message.pending && !editing;

    const nameOf = (userId: string) =>
        userId === currentUserId
            ? "You"
            : (room.members.find((member) => member.id === userId)?.username ??
                "Former member");

    function react(emoji: string) {
        setPicking(false);
        sendOrWarn(SocketEvent.TOGGLE_REACTION, { roomId, messageId, emoji });
    }

    function saveForLater() {
        sendMessage({
            roomId: savedRoomId!,
            type: message.type,
            content: message.content,
            fileUrl: message.fileUrl,
            fileName: message.fileName,
            fileSize: message.fileSize,
        });
        toast.success("Added to Saved messages");
    }

    function confirmDelete() {
        if (sendOrWarn(SocketEvent.DELETE_MESSAGE, { roomId, messageId })) {
            setConfirmingDelete(false);
        }
    }

    const actionClass = "rounded-md p-1.5 text-muted-foreground hover:bg-card hover:text-foreground";

    return (
        <div
            className={`group flex gap-2 pointer-coarse:flex-wrap ${isOwn ? "flex-row-reverse" : ""} ${startsBlock ? "mt-4" : "mt-1"}`}
        >
            {!isOwn && (
                <div className="w-8 shrink-0">
                    {startsBlock && (
                        <Avatar
                            id={message.senderId}
                            name={message.sender.username}
                            src={message.sender.avatar}
                            size={32}
                        />
                    )}
                </div>
            )}

            <div
                className={`flex max-w-[80%] min-w-0 flex-col md:max-w-[65%] ${isOwn ? "items-end" : "items-start"}`}
            >
                {startsBlock && (
                    <div className="mb-1 flex items-baseline gap-2 text-xs">
                        {!isOwn && (
                            <span
                                className="font-semibold"
                                style={{ color: personColor(message.senderId) }}
                            >
                                {message.sender.username}
                            </span>
                        )}
                        <time dateTime={message.createdAt} className="text-xs text-muted-foreground">
                            {formatTime(message.createdAt)}
                        </time>
                    </div>
                )}

                <div
                    onClick={() => setTapped((value) => !value)}
                    className={`max-w-full rounded-2xl px-3 py-1.5 text-sm ${isOwn ? "bg-primary text-primary-foreground" : "bg-card shadow-xs"} ${message.pending ? "opacity-60" : ""}`}
                >
                    {message.replyTo && (
                        <div
                            className="mt-0.5 mb-1.5 rounded-lg border-l-3 bg-popover px-2.5 py-1 text-xs text-foreground"
                            style={{ borderColor: personColor(message.replyTo.sender.id) }}
                        >
                            <div
                                className="font-semibold"
                                style={{ color: personColor(message.replyTo.sender.id) }}
                            >
                                {nameOf(message.replyTo.sender.id)}
                            </div>
                            <div className="line-clamp-2 wrap-anywhere">
                                {messagePreview(message.replyTo)}
                            </div>
                        </div>
                    )}

                    {editing ? (
                        <EditForm message={message} onDone={() => setEditing(false)} />
                    ) : (
                        <MessageBody message={message} onMediaLoad={onMediaLoad} />
                    )}

                    {message.isEdited && !message.isDeleted && !editing && (
                        <span className="text-xs opacity-75">Edited</span>
                    )}
                </div>

                {message.reactions.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                        {message.reactions.map(({ emoji, userIds }) => {
                            const mine = !!currentUserId && userIds.includes(currentUserId);

                            return (
                                <button
                                    key={emoji}
                                    onClick={() => react(emoji)}
                                    aria-pressed={mine}
                                    title={userIds.map(nameOf).join(", ")}
                                    className={`rounded-full border bg-card px-2 py-0.5 text-xs ${mine ? "border-link font-semibold" : "border-border"}`}
                                >
                                    {emoji} {userIds.length}
                                </button>
                            );
                        })}
                    </div>
                )}

                {picking && (
                    <div className="mt-1 flex rounded-full border border-border bg-card px-1">
                        {QUICK_REACTIONS.map((emoji) => (
                            <button
                                key={emoji}
                                onClick={() => react(emoji)}
                                aria-label={`React with ${emoji}`}
                                className="rounded-full p-1.5 text-lg hover:bg-muted"
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>
                )}

                {message.pending === "failed" ? (
                    <button
                        onClick={() => retryMessage(message)}
                        className="mt-1 text-xs font-medium text-destructive-foreground"
                    >
                        Not sent. Send again
                    </button>
                ) : (
                    showStatus &&
                    !room.isSaved && (
                        <div className="mt-1 text-xs text-muted-foreground">
                            <StatusLine room={room} message={message} />
                        </div>
                    )
                )}
            </div>

            {canAct && (
                <div
                    className={`flex items-center self-center opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:w-full pointer-coarse:opacity-100 ${isOwn ? "pointer-coarse:flex-row-reverse" : "pointer-coarse:pl-10"} ${tapped ? "" : "pointer-coarse:hidden"}`}
                >
                    <button
                        onClick={() => setPicking((open) => !open)}
                        aria-label="React"
                        aria-expanded={picking}
                        title="React"
                        className={actionClass}
                    >
                        <SmileyIcon size={17} />
                    </button>
                    <button
                        onClick={() => setReplyingTo(roomId, message)}
                        aria-label="Reply"
                        title="Reply"
                        className={actionClass}
                    >
                        <ArrowBendUpLeftIcon size={17} />
                    </button>
                    {savedRoomId && !room.isSaved && (
                        <button
                            onClick={saveForLater}
                            aria-label="Save"
                            title="Save"
                            className={actionClass}
                        >
                            <BookmarkSimpleIcon size={17} />
                        </button>
                    )}
                    {isOwn && message.type === "TEXT" && (
                        <button
                            onClick={() => setEditing(true)}
                            aria-label="Edit"
                            title="Edit"
                            className={actionClass}
                        >
                            <PencilSimpleIcon size={17} />
                        </button>
                    )}
                    {isOwn && (
                        <button
                            onClick={() => setConfirmingDelete(true)}
                            aria-label="Delete"
                            title="Delete"
                            className={actionClass}
                        >
                            <TrashIcon size={17} />
                        </button>
                    )}
                </div>
            )}

            {confirmingDelete && (
                <ConfirmDialog
                    title="Delete this message?"
                    description={
                        room.isSaved
                            ? "It will be removed from your saved messages."
                            : "It will be removed for everyone in this conversation."
                    }
                    confirmLabel="Delete"
                    onConfirm={confirmDelete}
                    onClose={() => setConfirmingDelete(false)}
                />
            )}
        </div>
    );
}
