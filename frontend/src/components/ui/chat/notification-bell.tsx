"use client";

import { useState } from "react";
import { Bell } from "lucide-react";
import { canAskForDesktopNotifications } from "@/lib/desktop-notifications";
import { formatListTime } from "@/lib/utils/date";
import { markAllNotificationsRead } from "@/services/notification.service";
import { useNotificationStore } from "@/store/notification.store";
import { useRoomStore } from "@/store/room.store";
import { AppNotification } from "@/types/notification";
import Modal from "../modals/modal";

export default function NotificationBell() {
    const notifications = useNotificationStore((state) => state.notifications);
    const rooms = useRoomStore((state) => state.rooms);
    const [open, setOpen] = useState(false);
    const [canAsk, setCanAsk] = useState(false);
    const unreadCount = notifications.filter((item) => !item.isRead).length;

    function handleOpen() {
        setCanAsk(canAskForDesktopNotifications());
        setOpen(true);
    }

    function handleSelect(notification: AppNotification) {
        const roomId = notification.metadata?.roomId;

        if (rooms.some((room) => room.id === roomId)) {
            useRoomStore.getState().openRoom(roomId!);
        }

        setOpen(false);
    }

    function handleMarkAllRead() {
        useNotificationStore.getState().markAllRead();
        markAllNotificationsRead().catch(console.error);
    }

    return (
        <>
            <button
                onClick={handleOpen}
                aria-label={
                    unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"
                }
                className="relative rounded-lg p-2 text-muted hover:bg-ground"
            >
                <Bell size={20} />
                {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 size-2.5 rounded-full border-2 border-panel bg-alert" />
                )}
            </button>

            {open && (
                <Modal title="Notifications" onClose={() => setOpen(false)}>
                    {canAsk && (
                        <button
                            onClick={() =>
                                Notification.requestPermission().then(() => setCanAsk(false))
                            }
                            className="mb-3 w-full rounded-lg bg-ground px-3 py-2 text-left text-sm font-medium text-brand"
                        >
                            Also notify me when Orvexa is in the background
                        </button>
                    )}

                    {notifications.length === 0 ? (
                        <p className="py-8 text-center text-sm text-muted">
                            New messages and group invites will show up here.
                        </p>
                    ) : (
                        <ul className="-mx-2 max-h-96 overflow-y-auto">
                            {notifications.map((item) => (
                                <li key={item.id}>
                                    <button
                                        onClick={() => handleSelect(item)}
                                        className="flex w-full items-start gap-3 rounded-lg p-2 text-left hover:bg-ground"
                                    >
                                        <span
                                            className={`mt-2 size-2 shrink-0 rounded-full ${item.isRead ? "" : "bg-alert"}`}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span
                                                className={`block truncate ${item.isRead ? "" : "font-semibold"}`}
                                            >
                                                {item.title}
                                            </span>
                                            <span className="block truncate text-sm text-muted">
                                                {item.content}
                                            </span>
                                        </span>
                                        <span className="text-xs text-muted">
                                            {formatListTime(item.createdAt)}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    {unreadCount > 0 && (
                        <button
                            onClick={handleMarkAllRead}
                            className="mt-3 font-medium text-brand"
                        >
                            Mark all as read
                        </button>
                    )}
                </Modal>
            )}
        </>
    );
}
