"use client";

import { timelineKey } from "@/lib/chat/timeline";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import toast from "react-hot-toast";
import type { Theme } from "emoji-picker-react";
import {
    PaperclipIcon,
    PaperPlaneRightIcon,
    SmileyIcon,
    XIcon,
} from "@phosphor-icons/react";
import { apiErrorMessage } from "@/lib/api/client";
import { personColor } from "@/lib/chat/person-color";
import { messagePreview } from "@/lib/chat/preview";
import { sendMessage } from "@/lib/chat/send-message";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { MAX_FILE_SIZE, uploadFile } from "@/services/upload.service";
import { useComposerStore } from "@/store/composer.store";
import { SocketEvent } from "@/types/socket";
import { Button } from "../button";
import AttachmentDialog, { Attachment } from "../modals/attachment-dialog";
import { AnimatePresence, motion } from "motion/react";
import { fade, spring } from "@/lib/motion";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";

//
// Large, and only needed once someone opens it
//
const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false });

const TYPING_TIMEOUT_MS = 2000;

//
// `driftId`: writes inside that Drift instead of the main conversation
//
export default function MessageInput({
    roomId,
    driftId,
    placeholder,
}: {
    roomId: string;
    driftId?: string;
    placeholder?: string;
}) {
    // Drafts and replies are kept per timeline
    const key = timelineKey(roomId, driftId);
    const text = useComposerStore((state) => state.drafts[key] ?? "");
    const replyingTo = useComposerStore((state) => state.replyingTo[key]);
    const setDraft = useComposerStore((state) => state.setDraft);
    const setReplyingTo = useComposerStore((state) => state.setReplyingTo);
    const touch = useCoarsePointer();
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [attachment, setAttachment] = useState<Attachment | null>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const [sends, setSends] = useState(0);
    const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const stopTyping = useCallback(() => {
        if (!typingTimer.current) {
            return;
        }

        clearTimeout(typingTimer.current);
        typingTimer.current = null;
        sendSocketEvent({ event: SocketEvent.STOP_TYPING, data: { roomId } });
    }, [roomId]);

    //
    // Switching rooms unmounts this component
    //
    useEffect(() => stopTyping, [stopTyping]);

    useEffect(() => {
        if (replyingTo) {
            inputRef.current?.focus();
        }
    }, [replyingTo]);

    function handleChange(value: string) {
        setDraft(key, value);

        if (!value.trim()) {
            stopTyping();
            return;
        }

        if (typingTimer.current) {
            clearTimeout(typingTimer.current);
        } else {
            sendSocketEvent({ event: SocketEvent.START_TYPING, data: { roomId } });
        }

        typingTimer.current = setTimeout(stopTyping, TYPING_TIMEOUT_MS);
    }

    function handleSend() {
        const content = text.trim();

        if (!content) {
            return;
        }

        setSends((count) => count + 1);

        sendMessage({ roomId, driftId, type: "TEXT", content, replyTo: replyingTo });
        setDraft(key, "");
        setReplyingTo(key, null);
        setEmojiOpen(false);
        stopTyping();
        inputRef.current?.focus();
    }

    //
    // Picked or pasted: show it first, the user decides whether to send it
    //
    function handleFile(file?: File) {
        if (!file) {
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            toast.error("Files can be up to 10 MB");
            return;
        }

        setAttachment({ file, previewUrl: URL.createObjectURL(file) });
    }

    function closeAttachment() {
        if (attachment) {
            URL.revokeObjectURL(attachment.previewUrl);
            setAttachment(null);
        }
    }

    async function sendAttachment({ file }: Attachment, caption: string) {
        try {
            const { fileUrl, fileName, fileSize, mimeType } = await uploadFile(file);

            sendMessage({
                roomId,
                driftId,
                type: mimeType.startsWith("image/") ? "IMAGE" : "FILE",
                content: caption || fileName,
                fileUrl,
                fileName,
                fileSize,
                replyTo: replyingTo,
            });
            setReplyingTo(key, null);

            return true;
        } catch (error) {
            toast.error(apiErrorMessage(error, `${file.name} could not be uploaded`));

            return false;
        }
    }

    return (
        <div className="relative px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 sm:pb-3">
            {attachment && (
                <AttachmentDialog
                    attachment={attachment}
                    onSend={(caption) => sendAttachment(attachment, caption)}
                    onClose={closeAttachment}
                />
            )}

            <AnimatePresence>
            {emojiOpen && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 6, transition: fade }}
                    transition={spring}
                    style={{ transformOrigin: "0% 100%" }}
                    className="absolute bottom-full left-3 z-10 mb-2"
                >
                    <EmojiPicker
                        onEmojiClick={({ emoji }) => handleChange(text + emoji)}
                        // Never wider or taller than what is free above the composer
                        width="min(20rem, calc(100vw - 1.5rem))"
                        height="min(23.75rem, calc(var(--app-height, 100dvh) - 5.5rem))"
                        previewConfig={{ showPreview: !touch }}
                        theme={
                            (document.documentElement.classList.contains("dark")
                                ? "dark"
                                : "light") as Theme
                        }
                    />
                </motion.div>
            )}
            </AnimatePresence>

            <AnimatePresence>
            {replyingTo && (
                <motion.div
                    key={replyingTo.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8, transition: fade }}
                    transition={spring}
                    className="mb-2 flex items-center gap-2 rounded-lg border-l-3 bg-card/70 px-3 py-1.5 text-xs backdrop-blur-xl"
                    style={{ borderColor: personColor(replyingTo.senderId) }}
                >
                    <span className="min-w-0 flex-1 truncate">
                        Replying to{" "}
                        <span
                            className="font-semibold"
                            style={{ color: personColor(replyingTo.senderId) }}
                        >
                            {replyingTo.sender.username}
                        </span>
                        : {messagePreview(replyingTo)}
                    </span>
                    <button
                        onClick={() => setReplyingTo(key, null)}
                        aria-label="Cancel reply"
                        className="rounded p-1 text-muted-foreground"
                    >
                        <XIcon size={16} />
                    </button>
                </motion.div>
            )}
            </AnimatePresence>

            <div className="flex items-end gap-1 rounded-2xl border bg-card/60 p-1.5 shadow-lg shadow-black/10 backdrop-blur-xl backdrop-saturate-150 transition-[border-color,box-shadow] duration-200 focus-within:border-link focus-within:shadow-primary/15">
                <Button
                    variant="ghost"
                    size="icon-lg"
                    onClick={() => setEmojiOpen((open) => !open)}
                    aria-label="Emoji"
                    aria-expanded={emojiOpen}
                >
                    <SmileyIcon className="size-5" />
                </Button>
                <Button
                    variant="ghost"
                    size="icon-lg"
                    onClick={() => fileRef.current?.click()}
                    aria-label="Attach a file"
                >
                    <PaperclipIcon className="size-5" />
                </Button>
                <input
                    ref={fileRef}
                    type="file"
                    hidden
                    accept="image/png,image/jpeg,image/webp,image/gif,.pdf,.zip,.txt"
                    onChange={(event) => {
                        handleFile(event.target.files?.[0]);

                        //
                        // Lets the same file be picked again
                        //
                        event.target.value = "";
                    }}
                />

                <textarea
                    ref={inputRef}
                    value={text}
                    onChange={(event) => handleChange(event.target.value)}
                    onKeyDown={(event) => {
                        //
                        // Enter sends, Shift+Enter adds a line; ignore
                        // Enter while an IME is composing. On-screen
                        // keyboards have no Shift+Enter, so there Enter
                        // adds a line and the button (or Ctrl+Enter) sends.
                        //
                        if (
                            event.key === "Enter" &&
                            !event.shiftKey &&
                            (!touch || event.ctrlKey || event.metaKey) &&
                            !event.nativeEvent.isComposing
                        ) {
                            event.preventDefault();
                            handleSend();
                        }
                    }}
                    onPaste={(event) => {
                        const file = event.clipboardData.files[0];

                        if (file) {
                            event.preventDefault();
                            handleFile(file);
                        }
                    }}
                    rows={1}
                    enterKeyHint={touch ? "enter" : "send"}
                    maxLength={4000}
                    placeholder={placeholder ?? "Write a message"}
                    aria-label="Message"
                    className="field-sizing-content max-h-[min(10rem,30dvh)] min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-muted-foreground"
                />

                <Button
                    size="icon-lg"
                    onClick={handleSend}
                    // Keeps the focus, so the on-screen keyboard stays open between messages
                    onMouseDown={(event) => event.preventDefault()}
                    disabled={!text.trim()}
                    aria-label="Send"
                    className="transition-[scale,box-shadow] active:scale-90"
                >
                    <motion.span
                        key={sends}
                        initial={sends ? { x: -14, opacity: 0 } : false}
                        animate={{ x: 0, opacity: 1 }}
                        transition={spring}
                        className="flex"
                    >
                        <PaperPlaneRightIcon weight="fill" />
                    </motion.span>
                </Button>
            </div>
        </div>
    );
}
