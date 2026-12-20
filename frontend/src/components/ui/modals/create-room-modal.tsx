"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/api/client";
import { createRoom } from "@/services/room.service";
import { useRoomStore } from "@/store/room.store";
import { Button } from "../button";
import { Input } from "../input";
import Modal from "./modal";

export default function CreateRoomModal({ onClose }: { onClose: () => void }) {
    const [name, setName] = useState("");
    const [saving, setSaving] = useState(false);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setSaving(true);

        try {
            const room = await createRoom(name.trim());

            useRoomStore.getState().upsertRoom(room);
            useRoomStore.getState().openRoom(room.id);
            onClose();
        } catch (error) {
            toast.error(apiErrorMessage(error, "The group could not be created"));
            setSaving(false);
        }
    }

    return (
        <Modal title="New group" onClose={onClose}>
            <form onSubmit={handleSubmit}>
                <label className="block text-sm font-medium" htmlFor="group-name">
                    Group name
                </label>
                <Input
                    id="group-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={100}
                    autoFocus
                    className="mt-1.5"
                />
                <p className="mt-2 text-sm text-muted-foreground">You can add people next.</p>
                <div className="mt-5 flex justify-end gap-2">
                    <Button variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" loading={saving} disabled={!name.trim()}>
                        Create group
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
