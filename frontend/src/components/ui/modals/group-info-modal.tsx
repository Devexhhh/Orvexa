"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { SignOutIcon, UserPlusIcon } from "@phosphor-icons/react";
import { apiErrorMessage } from "@/lib/api/client";
import { formatLastSeen } from "@/lib/utils/date";
import {
    addRoomMember,
    removeRoomMember,
    renameRoom,
} from "@/services/room.service";
import { UserSummary } from "@/services/user.service";
import { useAuthStore } from "@/store/auth.store";
import { usePresenceStore } from "@/store/presence.store";
import { useRoomStore } from "@/store/room.store";
import { Conversation, ConversationMember } from "@/types/conversation";
import Avatar from "../avatar";
import { Button } from "../button";
import { Input } from "../input";
import ConfirmDialog from "./confirm-dialog";
import Modal from "./modal";
import UserPicker from "./user-picker";
import { useNow } from "@/hooks/useNow";

interface GroupInfoModalProps {
    room: Conversation;
    onClose: () => void;
}

//
// Store updates come back over the socket (for everyone in the group),
// so these actions only have to call the API and report errors
//
export default function GroupInfoModal({ room, onClose }: GroupInfoModalProps) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const onlineUsers = usePresenceStore((state) => state.onlineUsers);
    const awayUsers = usePresenceStore((state) => state.awayUsers);

    // Keeps "last seen" current while the dialog is open
    useNow();
    const [adding, setAdding] = useState(false);
    const [name, setName] = useState(room.name);
    const [confirmingLeave, setConfirmingLeave] = useState(false);
    const [removing, setRemoving] = useState<ConversationMember | null>(null);

    const isOwner = room.members.some(
        (member) => member.id === currentUserId && member.role === "OWNER",
    );

    async function handleRename(event: React.FormEvent) {
        event.preventDefault();

        try {
            await renameRoom(room.id, name.trim());
            toast.success("Group renamed");
        } catch (error) {
            toast.error(apiErrorMessage(error, "The group could not be renamed"));
        }
    }

    async function handleAdd(user: UserSummary) {
        try {
            const member = await addRoomMember(room.id, user.id);

            useRoomStore.getState().addMember(room.id, member);
        } catch (error) {
            toast.error(apiErrorMessage(error, `${user.username} could not be added`));
        }
    }

    async function handleRemove(member: ConversationMember) {
        setRemoving(null);

        try {
            await removeRoomMember(room.id, member.id);
            toast.success(`${member.username} removed`);
        } catch (error) {
            toast.error(
                apiErrorMessage(error, `${member.username} could not be removed`),
            );
        }
    }

    async function handleLeave() {
        try {
            await removeRoomMember(room.id, currentUserId!);
            onClose();
        } catch (error) {
            toast.error(apiErrorMessage(error, "You could not leave the group"));
        }
    }

    if (adding) {
        return (
            <Modal title="Add people" onClose={() => setAdding(false)}>
                <UserPicker
                    actionLabel="Add"
                    excludeIds={room.members.map((member) => member.id)}
                    emptyText="Everyone on Orvexa is already in this group"
                    onPick={handleAdd}
                />
            </Modal>
        );
    }

    return (
        <Modal title={room.name} onClose={onClose}>
            {isOwner && (
                <form onSubmit={handleRename} className="mb-5 flex items-end gap-2">
                    <div className="flex-1">
                        <label className="text-sm font-medium" htmlFor="rename-group">
                            Group name
                        </label>
                        <Input
                            id="rename-group"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            maxLength={100}
                            className="mt-1.5"
                        />
                    </div>
                    <Button
                        type="submit"
                        disabled={!name.trim() || name.trim() === room.name}
                    >
                        Rename
                    </Button>
                </form>
            )}

            <button
                onClick={() => setAdding(true)}
                className="flex w-full items-center gap-3 rounded-lg py-2 text-sm font-medium text-link"
            >
                <span className="flex size-10 items-center justify-center rounded-full bg-muted">
                    <UserPlusIcon size={18} />
                </span>
                Add people
            </button>

            <ul className="max-h-72 overflow-y-auto">
                {room.members.map((member) => {
                    const online = onlineUsers.includes(member.id);
                    const away = online && awayUsers.includes(member.id);
                    const isSelf = member.id === currentUserId;

                    return (
                        <li key={member.id} className="flex items-center gap-3 py-2 text-sm">
                            <Avatar
                                id={member.id}
                                name={member.username}
                                src={member.avatar}
                                online={online}
                                away={away}
                            />
                            <div className="min-w-0 flex-1">
                                <div className="truncate">
                                    {member.username}
                                    {isSelf && <span className="text-muted-foreground"> (you)</span>}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {away ? "Away" : online ? "Online" : formatLastSeen(member.lastSeen)}
                                    {member.role === "OWNER" && " (owner)"}
                                </div>
                            </div>
                            {isOwner && !isSelf && (
                                <Button
                                    variant="destructive-outline"
                                    size="sm"
                                    onClick={() => setRemoving(member)}
                                    aria-label={`Remove ${member.username}`}
                                >
                                    Remove
                                </Button>
                            )}
                        </li>
                    );
                })}
            </ul>

            <div className="mt-4 border-t pt-4">
                <Button variant="destructive-outline" onClick={() => setConfirmingLeave(true)}>
                    <SignOutIcon />
                    Leave group
                </Button>
            </div>

            {confirmingLeave && (
                <ConfirmDialog
                    title={`Leave ${room.name}?`}
                    description={
                        room.members.length === 1
                            ? "You're the last person here. Leaving deletes the group and its messages."
                            : "You won't see this group or its messages unless someone adds you again."
                    }
                    confirmLabel="Leave group"
                    cancelLabel="Stay"
                    onConfirm={handleLeave}
                    onClose={() => setConfirmingLeave(false)}
                />
            )}
            {removing && (
                <ConfirmDialog
                    title={`Remove ${removing.username}?`}
                    description="They will lose access to this group and its messages."
                    confirmLabel="Remove"
                    onConfirm={() => handleRemove(removing)}
                    onClose={() => setRemoving(null)}
                />
            )}
        </Modal>
    );
}
