import toast from "react-hot-toast";
import { showDesktopNotification } from "@/lib/desktop-notifications";
import { markNotificationRead } from "@/services/notification.service";
import { useAuthStore } from "@/store/auth.store";
import { useMessageStore } from "@/store/message.store";
import { useNotificationStore } from "@/store/notification.store";
import { usePresenceStore } from "@/store/presence.store";
import { useRoomStore } from "@/store/room.store";
import { useTypingStore } from "@/store/typing.store";
import { SocketEvent } from "@/types/socket";

//
// Is the user looking at this room right now?
//
function isViewing(roomId?: string) {
    return (
        document.visibilityState === "visible" &&
        useRoomStore.getState().activeRoomId === roomId
    );
}

//
// Handlers read from stores with getState() so they always see current
// values instead of the ones captured when the socket connected.
//
// Wire payloads are untyped JSON from our own server.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function handleSocketEvent(event: SocketEvent, data: any) {
    const rooms = useRoomStore.getState();
    const messages = useMessageStore.getState();
    const typing = useTypingStore.getState();
    const presence = usePresenceStore.getState();
    const notifications = useNotificationStore.getState();
    const currentUserId = useAuthStore.getState().user?.id;

    switch (event) {
        case SocketEvent.MESSAGE_RECEIVED:
            if (data.senderId !== currentUserId && !isViewing(data.roomId)) {
                rooms.incrementUnread(data.roomId);
            }

            messages.receiveMessage(data);
            rooms.setLastMessage(data.roomId, data);

            if (data.savedFromId) {
                messages.setSaved([data.savedFromId], true);
            }
            typing.removeTypingUser(data.roomId, data.senderId);
            break;

        case SocketEvent.MESSAGE_EDITED:
            messages.editMessage(data.roomId, data.messageId, data.content);
            rooms.patchLastMessage(data.roomId, data.messageId, {
                content: data.content,
            });
            break;

        case SocketEvent.MESSAGE_DELETED:
            notifications.removeForMessage(data.messageId);
            messages.deleteMessage(data.roomId, data.messageId, data.content);
            rooms.patchLastMessage(data.roomId, data.messageId, {
                content: data.content,
                isDeleted: true,
            });
            break;

        //
        // Gone completely: removed from Saved messages, or deleted for me
        //
        case SocketEvent.MESSAGE_REMOVED: {
            notifications.removeForMessage(data.messageId);
            messages.removeMessage(data.roomId, data.messageId);

            if (data.savedFromId) {
                messages.setSaved([data.savedFromId], false);
            }

            const remaining = useMessageStore.getState().messages[data.roomId] ?? [];

            rooms.replaceLastMessage(data.roomId, data.messageId, remaining.at(-1) ?? null);
            break;
        }

        case SocketEvent.MESSAGE_REACTIONS_UPDATED:
            messages.patchMessage(data.roomId, data.messageId, {
                reactions: data.reactions,
            });
            break;

        case SocketEvent.ROOM_MESSAGE_SEEN:
            messages.markRoomRead(data.roomId, data.userId);

            //
            // Read in another tab or on another device
            //
            if (data.userId === currentUserId) {
                rooms.clearUnread(data.roomId);
                notifications.markRoomRead(data.roomId);
            }
            break;

        case SocketEvent.ROOM_ADDED:
            rooms.upsertRoom(data);
            break;

        case SocketEvent.ROOM_UPDATED:
            rooms.renameRoom(data.roomId, data.name);
            break;

        case SocketEvent.ROOM_REMOVED:
            rooms.removeRoom(data.roomId);
            messages.removeRoom(data.roomId);
            notifications.markRoomRead(data.roomId);
            break;

        case SocketEvent.ROOM_MEMBER_ADDED:
            rooms.addMember(data.roomId, data.member);
            break;

        case SocketEvent.ROOM_MEMBER_REMOVED:
            rooms.removeMember(data.roomId, data.userId, data.newOwnerId);
            typing.removeTypingUser(data.roomId, data.userId);
            break;

        case SocketEvent.USER_TYPING:
            if (data.userId !== currentUserId) {
                typing.addTypingUser(data.roomId, data.userId);
            }
            break;

        case SocketEvent.USER_STOPPED_TYPING:
            typing.removeTypingUser(data.roomId, data.userId);
            break;

        case SocketEvent.ONLINE_USERS:
            presence.setOnlineUsers(data.userIds, data.awayUserIds ?? []);
            break;

        case SocketEvent.USER_ONLINE:
            presence.addOnlineUser(data.userId);
            break;

        case SocketEvent.USER_STATUS:
            presence.setAway(data.userId, data.away);
            break;

        case SocketEvent.USER_OFFLINE:
            presence.removeOnlineUser(data.userId);
            typing.removeUserEverywhere(data.userId);
            rooms.setMemberLastSeen(data.userId, data.lastSeen);
            break;

        case SocketEvent.USER_UPDATED:
            rooms.updateProfile(data, currentUserId);
            messages.updateSender(data);

            if (data.id === currentUserId) {
                useAuthStore.getState().updateUser(data);
            }
            break;

        case SocketEvent.NEW_NOTIFICATION:
            if (isViewing(data.metadata?.roomId)) {
                markNotificationRead(data.id).catch(console.error);
                break;
            }

            notifications.addNotification(data);
            showDesktopNotification(data);
            break;

        case SocketEvent.ERROR:
            toast.error(data.message);
            break;

        case SocketEvent.RATE_LIMIT_EXCEEDED:
            toast.error("You're going too fast. Wait a few seconds, then try again.", {
                id: "rate-limit",
            });
            break;
    }
}
