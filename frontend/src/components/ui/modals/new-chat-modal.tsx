"use client";

import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/api/client";
import { createDirectRoom } from "@/services/room.service";
import { UserSummary } from "@/services/user.service";
import { useRoomStore } from "@/store/room.store";
import Modal from "./modal";
import UserPicker from "./user-picker";

export default function NewChatModal({ onClose }: { onClose: () => void }) {
    async function startChat(user: UserSummary) {
        try {
            const room = await createDirectRoom(user.id);

            useRoomStore.getState().upsertRoom(room);
            useRoomStore.getState().openRoom(room.id);
            onClose();
        } catch (error) {
            toast.error(apiErrorMessage(error, "The chat could not be started"));
        }
    }

    return (
        <Modal title="New chat" onClose={onClose}>
            <UserPicker
                actionLabel="Message"
                emptyText="Nobody else has joined Orvexa yet"
                onPick={startChat}
            />
        </Modal>
    );
}
