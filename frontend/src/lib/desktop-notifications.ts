import { useRoomStore } from "@/store/room.store";
import { AppNotification } from "@/types/notification";

export function canAskForDesktopNotifications() {
    return "Notification" in window && Notification.permission === "default";
}

//
// Only when the app is in the background and the user allowed it
//
export function showDesktopNotification(notification: AppNotification) {
    if (
        document.visibilityState === "visible" ||
        !("Notification" in window) ||
        Notification.permission !== "granted"
    ) {
        return;
    }

    const roomId = notification.metadata?.roomId;

    const popup = new Notification(notification.title, {
        body: notification.content || undefined,
        tag: roomId,
    });

    popup.onclick = () => {
        window.focus();
        popup.close();

        if (roomId) {
            useRoomStore.getState().openRoom(roomId);
        }
    };
}
