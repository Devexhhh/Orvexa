"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/api/client";
import { messagePreview } from "@/lib/chat/preview";
import { personColor } from "@/lib/chat/person-color";
import { createDrift } from "@/services/living.service";
import { useLivingStore } from "@/store/living.store";
import { Message } from "@/types/message";
import { Button } from "../button";
import { Input } from "../input";
import Modal from "../modals/modal";

export default function DriftDialog({ message }: { message: Message }) {
    const [title, setTitle] = useState("");
    const [saving, setSaving] = useState(false);
    const close = () => useLivingStore.getState().startDrift(null);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setSaving(true);

        try {
            const drift = await createDrift(message.roomId, message.id, title.trim());
            const living = useLivingStore.getState();

            living.upsertDrift(drift);
            living.openPanel(message.roomId, { view: "drift", driftId: drift.id });
            close();
        } catch (error) {
            toast.error(apiErrorMessage(error, "The Drift could not be started"));
            setSaving(false);
        }
    }

    return (
        <Modal title="Start a Drift" onClose={close}>
            <form onSubmit={handleSubmit}>
                <p className="text-sm text-muted-foreground">
                    Take one part of the conversation somewhere of its own. Everyone in this chat
                    can join in, and anything useful can be sent back here.
                </p>

                <blockquote
                    className="mt-4 rounded-lg border-l-3 bg-muted/60 px-3 py-2 text-sm"
                    style={{ borderColor: personColor(message.senderId) }}
                >
                    <span className="font-semibold" style={{ color: personColor(message.senderId) }}>
                        {message.sender.username}
                    </span>
                    <span className="mt-0.5 line-clamp-3 block wrap-anywhere">{messagePreview(message)}</span>
                </blockquote>

                <label className="mt-4 block text-sm font-medium" htmlFor="drift-title">
                    What will this Drift be about?
                </label>
                <Input
                    id="drift-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={80}
                    placeholder="For example: Backend architecture"
                    autoFocus
                    className="mt-1.5"
                />

                <div className="mt-5 flex justify-end gap-2">
                    <Button variant="ghost" onClick={close}>
                        Cancel
                    </Button>
                    <Button type="submit" loading={saving} disabled={!title.trim()}>
                        Start the Drift
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
