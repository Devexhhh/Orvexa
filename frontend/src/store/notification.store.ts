import { create } from "zustand";
import { AppNotification } from "@/types/notification";

interface NotificationState {
    notifications: AppNotification[];
    setNotifications: (notifications: AppNotification[]) => void;
    addNotification: (notification: AppNotification) => void;
    markAllRead: () => void;
    markRoomRead: (roomId: string) => void;
    removeForMessage: (messageId: string) => void;
    reset: () => void;
}

const read = (notification: AppNotification) => ({ ...notification, isRead: true });

export const useNotificationStore = create<NotificationState>((set) => ({
    notifications: [],

    setNotifications: (notifications) => set({ notifications }),

    addNotification: (notification) =>
        set((state) => ({
            notifications: [notification, ...state.notifications].slice(0, 50),
        })),

    markAllRead: () =>
        set((state) => ({ notifications: state.notifications.map(read) })),

    markRoomRead: (roomId) =>
        set((state) => ({
            notifications: state.notifications.map((notification) =>
                notification.metadata?.roomId === roomId
                    ? read(notification)
                    : notification,
            ),
        })),

    removeForMessage: (messageId) =>
        set((state) => ({
            notifications: state.notifications.filter(
                (notification) => notification.metadata?.messageId !== messageId,
            ),
        })),

    reset: () => set({ notifications: [] }),
}));
