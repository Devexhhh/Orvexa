"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useTransform } from "motion/react";
import Image from "next/image";
import toast from "react-hot-toast";
import {
    ArrowBendUpLeftIcon,
    ArrowUDownLeftIcon,
    BookmarkSimpleIcon,
    CopyIcon,
    LinkIcon,
    ShareFatIcon,
    DiamondsFourIcon,
    DotsSixVerticalIcon,
    DotsThreeVerticalIcon,
    GitBranchIcon,
    FileTextIcon,
    PencilSimpleIcon,
    SmileyIcon,
    TrashIcon,
} from "@phosphor-icons/react";
import { personColor } from "@/lib/chat/person-color";
import { messagePreview } from "@/lib/chat/preview";
import { retryMessage } from "@/lib/chat/send-message";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { formatTime } from "@/lib/utils/date";
import { formatFileSize } from "@/lib/utils/file";
import { copyText } from "@/lib/utils/clipboard";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { useAuthStore } from "@/store/auth.store";
import { useComposerStore } from "@/store/composer.store";
import { useMessageStore } from "@/store/message.store";
import { useSavedRoomId } from "@/store/room.store";
import { Conversation } from "@/types/conversation";
import { Message } from "@/types/message";
import { SocketEvent } from "@/types/socket";
import Avatar from "../avatar";
import ConfirmDialog from "../modals/confirm-dialog";
import ForwardDialog from "../modals/forward-dialog";
import { fade, spring } from "@/lib/motion";
import { apiErrorMessage } from "@/lib/api/client";
import { timelineKey } from "@/lib/chat/timeline";
import { relicApi, returnToSource } from "@/services/living.service";
import { useLivingStore, useRoomDrifts, useRoomRelics } from "@/store/living.store";
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../menu";
import { DriftThreads, ReturnedFrom } from "../living/drift-threads";
import { RelicGlyph } from "../living/relic-kinds";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🎉"];

// How far (in pointer pixels) a message is dragged to start a reply
const SWIPE_REPLY_PX = 70;

// Messages younger than this animate in when they appear
const FRESH_MS = 5000;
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
    // data-search-text: where search matches are highlighted
    return <span data-search-text>{text.split(URL_PATTERN).map((part, index) =>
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
    )}</span>;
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
                        className="my-1 h-auto max-h-[min(20rem,60dvh)] w-auto max-w-full rounded-lg"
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
            <div className="mt-1.5 flex gap-1.5 text-sm font-medium">
                <button
                    onClick={save}
                    className="rounded-md bg-primary-foreground/15 px-2.5 py-0.5 transition-[background-color,scale] hover:bg-primary-foreground/25 active:scale-95"
                >
                    Save
                </button>
                <button
                    onClick={onDone}
                    className="rounded-md px-2.5 py-0.5 transition-[background-color,scale] hover:bg-primary-foreground/10 active:scale-95"
                >
                    Cancel
                </button>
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
    const [confirmingHide, setConfirmingHide] = useState(false);
    const [forwarding, setForwarding] = useState(false);
    const saved = useMessageStore((state) => !!state.saved[message.id]);
    const pickerRef = useRef<HTMLDivElement>(null);

    //
    // Dragging a message to the right starts a reply. The bubble follows
    // with resistance, the reply arrow fills in, then it springs back.
    //
    const dragX = useMotionValue(0);
    const replyHint = useTransform(dragX, [0, SWIPE_REPLY_PX / 2], [0, 1]);
    const replyHintScale = useTransform(dragX, [0, SWIPE_REPLY_PX / 2], [0.4, 1]);
    const pickerButtonRef = useRef<HTMLButtonElement>(null);
    const [fresh] = useState(
        () =>
            !!message.pending ||
            Date.now() - new Date(message.createdAt).getTime() < FRESH_MS,
    );

    const savedRoomId = useSavedRoomId();
    const { id: messageId, roomId } = message;

    //
    // Living conversations: Drifts branch off main messages, any message
    // can go into a Relic. Not in Saved messages, which is only yours.
    //
    const living = !room.isSaved;
    // Swiping to reply is for touch; with a mouse, dragging selects text
    const touch = useCoarsePointer();

    // Text messages copy their words; photos and files copy their link
    async function copy() {
        const isText = message.type === "TEXT";

        if (await copyText(isText ? message.content : (message.fileUrl ?? message.content))) {
            toast.success(isText ? "Text copied" : "Link copied");
        } else {
            toast.error("Couldn't copy. Select the text and press Ctrl+C instead.");
        }
    }
    const replyKey = timelineKey(roomId, message.driftId);
    const roomDrifts = useRoomDrifts(roomId);
    const roomRelics = useRoomRelics(roomId);
    const drifts = useMemo(
        () => (message.driftId ? [] : roomDrifts.filter((drift) => drift.originMessageId === messageId)),
        [roomDrifts, message.driftId, messageId],
    );
    const openRelics = roomRelics.filter((relic) => relic.status !== "ARCHIVED");
    const gripRef = useRef<HTMLSpanElement>(null);

    // The grip starts a drag onto a Relic, not the swipe-to-reply
    useEffect(() => {
        const grip = gripRef.current;
        const stop = (event: PointerEvent) => event.stopPropagation();

        grip?.addEventListener("pointerdown", stop);

        return () => grip?.removeEventListener("pointerdown", stop);
    });

    async function sendBack() {
        try {
            await returnToSource(roomId, message.driftId!, messageId);
            toast.success("Sent back to the main conversation");
        } catch (error) {
            toast.error(apiErrorMessage(error, "It could not be sent back"));
        }
    }

    async function addToRelic(relicId: string, title: string) {
        try {
            await relicApi.addItem(roomId, relicId, messageId);
            toast.success(`Added to ${title}`);
        } catch (error) {
            toast.error(apiErrorMessage(error, "It could not be added"));
        }
    }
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

    useEffect(() => {
        if (!picking) {
            return;
        }

        function closeOutside(event: PointerEvent) {
            const target = event.target as Node;

            if (
                !pickerRef.current?.contains(target) &&
                !pickerButtonRef.current?.contains(target)
            ) {
                setPicking(false);
            }
        }

        function closeOnEscape(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setPicking(false);
            }
        }

        document.addEventListener("pointerdown", closeOutside);
        document.addEventListener("keydown", closeOnEscape);

        return () => {
            document.removeEventListener("pointerdown", closeOutside);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [picking]);

    //
    // The bookmark keeps one copy in Saved messages; tapping again removes
    // it. The icon changes at once and the server confirms it.
    //
    function toggleSaved() {
        const store = useMessageStore.getState();

        store.setSaved([messageId], !saved);

        if (!sendOrWarn(SocketEvent.SAVE_MESSAGE, { roomId, messageId, saved: !saved })) {
            store.setSaved([messageId], saved);
            return;
        }

        toast.success(saved ? "Removed from Saved messages" : "Added to Saved messages", {
            id: `saved-${messageId}`,
        });
    }

    function confirmHide() {
        if (sendOrWarn(SocketEvent.HIDE_MESSAGE, { roomId, messageId })) {
            setConfirmingHide(false);
        }
    }

    function confirmDelete() {
        if (sendOrWarn(SocketEvent.DELETE_MESSAGE, { roomId, messageId })) {
            setConfirmingDelete(false);
        }
    }

    const actionsClass = `flex items-center self-center opacity-0 @max-lg:pointer-fine:pointer-events-none @max-lg:pointer-fine:group-hover:pointer-events-auto @max-lg:pointer-fine:group-focus-within:pointer-events-auto @max-lg:pointer-fine:absolute @max-lg:pointer-fine:-top-7 @max-lg:pointer-fine:z-10 @max-lg:pointer-fine:rounded-lg @max-lg:pointer-fine:bg-sheet @max-lg:pointer-fine:shadow-md @max-lg:pointer-fine:ring-1 @max-lg:pointer-fine:ring-border ${isOwn ? "@max-lg:pointer-fine:right-0" : "@max-lg:pointer-fine:left-10"} transition-[opacity,translate] duration-200 ease-out group-focus-within:translate-x-0 group-focus-within:opacity-100 group-hover:translate-x-0 group-hover:opacity-100 pointer-coarse:w-full pointer-coarse:translate-x-0 ${isOwn ? "translate-x-2" : "-translate-x-2"} pointer-coarse:opacity-100 ${isOwn ? "pointer-coarse:flex-row-reverse" : "pointer-coarse:pl-10"} ${tapped ? "" : "pointer-coarse:hidden"}`;

    const actionClass =
        "rounded-md p-1.5 text-muted-foreground pointer-coarse:p-2.5 transition-[color,background-color,scale] duration-150 hover:scale-110 hover:bg-card hover:text-foreground active:scale-95";

    return (
        <motion.div
            initial={fresh ? { opacity: 0, y: 14, scale: 0.96 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={spring}
            drag={canAct && touch ? "x" : false}
            dragDirectionLock
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={{ left: 0, right: 0.5 }}
            dragSnapToOrigin
            onDragEnd={(_, info) => {
                if (info.offset.x > SWIPE_REPLY_PX) {
                    navigator.vibrate?.(10);
                    setReplyingTo(replyKey, message);
                }
            }}
            style={{ x: dragX, transformOrigin: isOwn ? "100% 100%" : "0% 100%" }}
            className={`group relative flex gap-2 pointer-coarse:flex-wrap ${isOwn ? "flex-row-reverse" : ""} ${startsBlock ? "mt-4" : "mt-1"}`}
        >
            <motion.span
                aria-hidden
                style={{ opacity: replyHint, scale: replyHintScale }}
                className="absolute top-1/2 -left-9 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-card text-muted-foreground shadow-sm"
            >
                <ArrowBendUpLeftIcon size={15} weight="bold" />
            </motion.span>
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
                className={`flex max-w-[85%] min-w-0 flex-col @xl:max-w-[75%] @3xl:max-w-[min(65%,42rem)] ${isOwn ? "items-end" : "items-start"}`}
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
                    className={`max-w-full rounded-2xl px-3 py-1.5 text-sm transition-shadow duration-200 hover:shadow-md ${message.returnedFrom ? "outline-1 outline-offset-2 outline-primary/45 outline-dashed" : ""} ${isOwn ? "rounded-br-md bg-linear-to-br from-primary to-[color-mix(in_oklab,var(--primary),var(--primary-deep)_45%)] text-primary-foreground shadow-sm shadow-primary/25 selection:bg-primary-foreground/35 selection:text-primary-foreground" : "rounded-bl-md bg-card/90 shadow-xs ring-1 ring-border/60"} ${message.pending ? "opacity-60" : ""}`}
                >
                    {message.isForwarded && (
                        <span className={`mb-0.5 flex items-center gap-1 text-xs italic ${isOwn ? "text-primary-foreground/75" : "text-muted-foreground"}`}>
                            <ShareFatIcon size={12} weight="fill" />
                            Forwarded
                        </span>
                    )}
                    <ReturnedFrom message={message} isOwn={isOwn} />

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

                    <AnimatePresence mode="wait" initial={false}>
                        {editing ? (
                            <motion.div
                                key="edit"
                                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                                transition={spring}
                            >
                                <EditForm message={message} onDone={() => setEditing(false)} />
                            </motion.div>
                        ) : (
                            <motion.div
                                key="body"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={fade}
                            >
                                <MessageBody message={message} onMediaLoad={onMediaLoad} />
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {message.isEdited && !message.isDeleted && !editing && (
                        <span className="text-xs opacity-75">Edited</span>
                    )}
                </div>

                {message.reactions.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                        <AnimatePresence initial={false}>
                            {message.reactions.map(({ emoji, userIds }) => {
                                const mine = !!currentUserId && userIds.includes(currentUserId);

                                return (
                                    <motion.button
                                        key={emoji}
                                        initial={{ opacity: 0, scale: 0.5 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.5 }}
                                        whileTap={{ scale: 0.9 }}
                                        transition={spring}
                                        onClick={() => react(emoji)}
                                        aria-pressed={mine}
                                        title={userIds.map(nameOf).join(", ")}
                                        className={`flex items-center gap-1 rounded-full border bg-card px-2 py-0.5 text-xs transition-colors hover:border-link ${mine ? "border-link font-semibold" : "border-border"}`}
                                    >
                                        {emoji}
                                        <motion.span
                                            key={userIds.length}
                                            initial={{ opacity: 0, y: -6 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={spring}
                                        >
                                            {userIds.length}
                                        </motion.span>
                                    </motion.button>
                                );
                            })}
                        </AnimatePresence>
                    </div>
                )}

                {living && <DriftThreads drifts={drifts} isOwn={isOwn} />}

                {message.returnedAs && (
                    <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                        <ArrowUDownLeftIcon size={12} />
                        Sent back to the main conversation
                    </span>
                )}

                <AnimatePresence>
                    {picking && (
                        <motion.div
                            ref={pickerRef}
                            initial={{ opacity: 0, scale: 0.85, y: -6 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: -4, transition: fade }}
                            transition={spring}
                            style={{ transformOrigin: isOwn ? "100% 0%" : "0% 0%" }}
                            className="mt-1 flex rounded-full border border-border bg-card/90 px-1 shadow-lg shadow-black/10 backdrop-blur-xl"
                        >
                            {QUICK_REACTIONS.map((emoji, index) => (
                                <motion.button
                                    key={emoji}
                                    initial={{ opacity: 0, y: 8, scale: 0.6 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    whileHover={{ scale: 1.3, y: -2 }}
                                    whileTap={{ scale: 0.9 }}
                                    transition={{ ...spring, delay: index * 0.025 }}
                                    onClick={() => react(emoji)}
                                    aria-label={`React with ${emoji}`}
                                    className="rounded-full p-1.5 text-lg pointer-coarse:px-2 pointer-coarse:py-2"
                                >
                                    {emoji}
                                </motion.button>
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>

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
                        <motion.div
                            key={`${message.pending ?? "sent"}-${message.readBy.length}`}
                            initial={{ opacity: 0, y: -3 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={fade}
                            className="mt-1 text-xs text-muted-foreground"
                        >
                            <StatusLine room={room} message={message} />
                        </motion.div>
                    )
                )}
            </div>

            {canAct && (
                <div
                    className={actionsClass}
                >
                    <button
                        ref={pickerButtonRef}
                        onClick={() => setPicking((open) => !open)}
                        aria-label="React"
                        aria-expanded={picking}
                        title="React"
                        className={actionClass}
                    >
                        <SmileyIcon size={17} />
                    </button>
                    <button
                        onClick={() => setReplyingTo(replyKey, message)}
                        aria-label="Reply"
                        title="Reply"
                        className={actionClass}
                    >
                        <ArrowBendUpLeftIcon size={17} />
                    </button>
                    {savedRoomId && !room.isSaved && (
                        <button
                            onClick={toggleSaved}
                            aria-label={saved ? "Remove from Saved messages" : "Save"}
                            aria-pressed={saved}
                            title={saved ? "Remove from Saved messages" : "Save"}
                            className={`${actionClass} ${saved ? "text-link hover:text-link" : ""}`}
                        >
                            <motion.span
                                key={String(saved)}
                                initial={{ scale: 0.5 }}
                                animate={{ scale: 1 }}
                                transition={spring}
                                className="flex"
                            >
                                <BookmarkSimpleIcon size={17} weight={saved ? "fill" : "regular"} />
                            </motion.span>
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
                    <Menu>
                        <MenuTrigger aria-label="More" title="More" className={actionClass}>
                            <DotsThreeVerticalIcon size={17} weight="bold" />
                        </MenuTrigger>
                        <MenuPopup align={isOwn ? "end" : "start"} className="min-w-52">
                            <MenuItem onClick={copy}>
                                {message.type === "TEXT" ? <CopyIcon /> : <LinkIcon />}
                                {message.type === "TEXT" ? "Copy text" : "Copy link"}
                            </MenuItem>
                            <MenuItem onClick={() => setForwarding(true)}>
                                <ShareFatIcon />
                                Forward
                            </MenuItem>
                            {living && <MenuSeparator />}
                            {living && !message.driftId && (
                                <MenuItem onClick={() => useLivingStore.getState().startDrift(message)}>
                                    <GitBranchIcon />
                                    Start a Drift
                                </MenuItem>
                            )}
                            {message.driftId && !message.returnedAs && (
                                <MenuItem onClick={sendBack}>
                                    <ArrowUDownLeftIcon />
                                    Return to source
                                </MenuItem>
                            )}
                            {living && (
                                <MenuItem
                                    onClick={() =>
                                        useLivingStore.getState().startRelic({ roomId, messageIds: [messageId] })
                                    }
                                >
                                    <DiamondsFourIcon />
                                    Make a Relic
                                </MenuItem>
                            )}
                            {living && openRelics.length > 0 && (
                                <>
                                    <MenuSeparator />
                                    <MenuGroup>
                                        <MenuGroupLabel>Add to a Relic</MenuGroupLabel>
                                        {openRelics.map((relic) => (
                                            <MenuItem
                                                key={relic.id}
                                                disabled={relic.items.some((item) => item.message.id === messageId)}
                                                onClick={() => addToRelic(relic.id, relic.title)}
                                            >
                                                <RelicGlyph type={relic.type} size={18} />
                                                <span className="truncate font-serif italic">{relic.title}</span>
                                            </MenuItem>
                                        ))}
                                    </MenuGroup>
                                </>
                            )}
                        </MenuPopup>
                    </Menu>
                    {living && (
                        <span
                            ref={gripRef}
                            draggable
                            onDragStart={(event) => {
                                event.dataTransfer.setData("text/x-orvexa-message", messageId);
                                event.dataTransfer.effectAllowed = "copy";
                                useLivingStore.getState().setDragging(message);
                            }}
                            onDragEnd={() => useLivingStore.getState().setDragging(null)}
                            aria-hidden
                            title="Drag onto a Relic"
                            className={`${actionClass} cursor-grab active:cursor-grabbing pointer-coarse:hidden`}
                        >
                            <DotsSixVerticalIcon size={17} weight="bold" />
                        </span>
                    )}
                </div>
            )}

            {message.isDeleted && !message.pending && (
                <div className={actionsClass}>
                    <button
                        onClick={() => setConfirmingHide(true)}
                        aria-label="Delete for me"
                        title="Delete for me"
                        className={actionClass}
                    >
                        <TrashIcon size={17} />
                    </button>
                </div>
            )}

            {forwarding && <ForwardDialog message={message} onClose={() => setForwarding(false)} />}
            {confirmingHide && (
                <ConfirmDialog
                    title="Delete for me?"
                    description="It will disappear from this chat for you. Others still see that a message was deleted."
                    confirmLabel="Delete for me"
                    onConfirm={confirmHide}
                    onClose={() => setConfirmingHide(false)}
                />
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
        </motion.div>
    );
}
