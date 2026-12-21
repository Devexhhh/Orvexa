"use client";

import { useState } from "react";
import Image from "next/image";
import { FileTextIcon, PaperPlaneRightIcon } from "@phosphor-icons/react";
import { formatFileSize } from "@/lib/utils/file";
import { Button } from "../button";
import { Input } from "../input";
import Modal from "./modal";
import { BorderBeam } from "../border-beam";

export interface Attachment {
    file: File;

    //
    // Object URL made when the file was picked
    //
    previewUrl: string;
}

interface AttachmentDialogProps {
    attachment: Attachment;

    //
    // Resolves to false when the upload failed, so it can be tried again
    //
    onSend: (caption: string) => Promise<boolean>;
    onClose: () => void;
}

//
// Nothing is uploaded until the user has seen the file and pressed Send
//
export default function AttachmentDialog({
    attachment: { file, previewUrl },
    onSend,
    onClose,
}: AttachmentDialogProps) {
    const [caption, setCaption] = useState("");
    const [sending, setSending] = useState(false);
    const isImage = file.type.startsWith("image/");

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setSending(true);

        if (await onSend(caption.trim())) {
            onClose();
        } else {
            setSending(false);
        }
    }

    return (
        <Modal
            title={isImage ? "Send this photo?" : "Send this file?"}
            onClose={() => !sending && onClose()}
        >
            <form onSubmit={handleSubmit}>
                {isImage && (
                    <div className="relative mb-3 flex justify-center overflow-hidden rounded-xl border bg-muted p-3">
                        <Image
                            src={previewUrl}
                            alt={`Preview of ${file.name}`}
                            width={400}
                            height={300}
                            unoptimized
                            className="h-auto max-h-72 w-auto max-w-full rounded-lg"
                        />
                        {/* Draws the eye to what is about to be sent */}
                        <BorderBeam size={90} duration={7} colorFrom="var(--link)" colorTo="var(--primary-deep)" />
                    </div>
                )}

                <div className="flex items-center gap-3 text-sm">
                    {!isImage && (
                        <FileTextIcon size={36} weight="duotone" className="shrink-0 text-link" />
                    )}
                    <div className="min-w-0">
                        <div className="truncate font-medium">{file.name}</div>
                        <div className="text-muted-foreground">{formatFileSize(file.size)}</div>
                    </div>
                </div>

                <Input
                    value={caption}
                    onChange={(event) => setCaption(event.target.value)}
                    placeholder="Add a caption"
                    aria-label="Caption"
                    maxLength={1000}
                    autoFocus
                    className="mt-4"
                />

                <div className="mt-5 flex justify-end gap-2">
                    <Button variant="ghost" onClick={onClose} disabled={sending}>
                        Cancel
                    </Button>
                    <Button type="submit" loading={sending}>
                        <PaperPlaneRightIcon weight="fill" />
                        Send
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
