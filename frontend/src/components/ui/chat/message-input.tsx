"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import toast from "react-hot-toast";
import { Paperclip, SendHorizontal, Smile, X } from "lucide-react";
import { apiErrorMessage } from "@/lib/api/client";
import { personColor } from "@/lib/chat/person-color";
import { messagePreview } from "@/lib/chat/preview";
import { sendMessage } from "@/lib/chat/send-message";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { MAX_FILE_SIZE, uploadFile } from "@/services/upload.service";
import { useComposerStore } from "@/store/composer.store";
import { SocketEvent } from "@/types/socket";

//
// Large, and only needed once someone opens it
//
const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false });

const TYPING_TIMEOUT_MS = 2000;

export default function MessageInput({ roomId }: { roomId: string }) {
    const text = useComposerStore((state) => state.drafts[roomId] ?? "");
    const replyingTo = useComposerStore((state) => state.replyingTo[roomId]);
    const setDraft = useComposerStore((state) => state.setDraft);
    const setReplyingTo = useComposerStore((state) => state.setReplyingTo);
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [uploading, setUploading] = useState(false);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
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
        setDraft(roomId, value);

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

        sendMessage({ roomId, type: "TEXT", content, replyTo: replyingTo });
        setDraft(roomId, "");
        setReplyingTo(roomId, null);
        setEmojiOpen(false);
        stopTyping();
        inputRef.current?.focus();
    }

    async function handleFile(file?: File) {
        if (!file || uploading) {
            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            toast.error("Files can be up to 10 MB");
            return;
        }

        setUploading(true);

        try {
            const { fileUrl, fileName, fileSize, mimeType } = await uploadFile(file);

            sendMessage({
                roomId,
                type: mimeType.startsWith("image/") ? "IMAGE" : "FILE",
                content: fileName,
                fileUrl,
                fileName,
                fileSize,
                replyTo: replyingTo,
            });
            setReplyingTo(roomId, null);
        } catch (error) {
            toast.error(apiErrorMessage(error, `${file.name} could not be uploaded`));
        } finally {
            setUploading(false);
        }
    }

    const iconButton = "rounded-lg p-2.5 text-muted hover:bg-ground disabled:opacity-50";

    return (
        <div className="relative border-t border-line bg-panel p-3">
            {emojiOpen && (
                <div className="absolute bottom-full left-3 z-10 mb-2">
                    <EmojiPicker
                        onEmojiClick={({ emoji }) => handleChange(text + emoji)}
                        width={320}
                        height={380}
                    />
                </div>
            )}

            {replyingTo && (
                <div
                    className="mb-2 flex items-center gap-2 border-l-4 bg-ground px-3 py-1.5 text-sm"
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
                        onClick={() => setReplyingTo(roomId, null)}
                        aria-label="Cancel reply"
                        className="rounded p-1 text-muted"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            <div className="flex items-end gap-1">
                <button
                    onClick={() => setEmojiOpen((open) => !open)}
                    aria-label="Emoji"
                    aria-expanded={emojiOpen}
                    className={iconButton}
                >
                    <Smile size={20} />
                </button>

                <button
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    aria-label="Attach a file"
                    className={iconButton}
                >
                    <Paperclip size={20} />
                </button>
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
                        // Enter while an IME is composing
                        //
                        if (
                            event.key === "Enter" &&
                            !event.shiftKey &&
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
                    maxLength={4000}
                    placeholder={uploading ? "Uploading…" : "Write a message"}
                    aria-label="Message"
                    className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none rounded-lg bg-ground px-3 py-2.5 placeholder:text-muted"
                />

                <button
                    onClick={handleSend}
                    disabled={!text.trim()}
                    aria-label="Send"
                    className="rounded-lg bg-brand p-2.5 text-on-brand disabled:opacity-40"
                >
                    <SendHorizontal size={20} />
                </button>
            </div>
        </div>
    );
}
