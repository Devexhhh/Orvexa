"use client";

import { useState } from "react";
import { BellIcon } from "@phosphor-icons/react";
import { canAskForDesktopNotifications } from "@/lib/desktop-notifications";
import { formatListTime } from "@/lib/utils/date";
import { markAllNotificationsRead } from "@/services/notification.service";
import { useNotificationStore } from "@/store/notification.store";
import { useRoomStore } from "@/store/room.store";
import { AppNotification } from "@/types/notification";
import { Button } from "../button";
import Modal from "../modals/modal";
import RailButton from "./rail-button";
import { motion } from "motion/react";
import { spring } from "@/lib/motion";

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
            <RailButton
                label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
                badge={unreadCount > 0}
                onClick={handleOpen}
            >
                <BellIcon />
            </RailButton>

            {open && (
                <Modal title="Notifications" onClose={() => setOpen(false)}>
                    {canAsk && (
                        <button
                            onClick={() =>
                                Notification.requestPermission().then(() => setCanAsk(false))
                            }
                            className="mb-3 w-full rounded-lg bg-muted px-3 py-2 text-left text-sm font-medium text-link"
                        >
                            Also notify me when Orvexa is in the background
                        </button>
                    )}

                    {notifications.length === 0 ? (
                        <p className="py-8 text-center text-sm text-muted-foreground">
                            New messages and group invites will show up here.
                        </p>
                    ) : (
                        <ul className="-mx-2 max-h-96 overflow-y-auto">
                            {notifications.map((item, index) => (
                                <motion.li
                                    key={item.id}
                                    initial={{ opacity: 0, x: -8 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ ...spring, delay: Math.min(index, 8) * 0.03 }}
                                >
                                    <button
                                        onClick={() => handleSelect(item)}
                                        className="flex w-full items-start gap-3 rounded-lg p-2 text-left transition-colors duration-150 hover:bg-muted"
                                    >
                                        <span
                                            className={`mt-2 size-2 shrink-0 rounded-full ${item.isRead ? "" : "bg-destructive"}`}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span
                                                className={`block truncate ${item.isRead ? "" : "font-semibold"}`}
                                            >
                                                {item.title}
                                            </span>
                                            <span className="block truncate text-sm text-muted-foreground">
                                                {item.content}
                                            </span>
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            {formatListTime(item.createdAt)}
                                        </span>
                                    </button>
                                </motion.li>
                            ))}
                        </ul>
                    )}

                    {unreadCount > 0 && (
                        <Button
                            variant="outline"
                            size="sm"
                            className="mt-3"
                            onClick={handleMarkAllRead}
                        >
                            Mark all as read
                        </Button>
                    )}
                </Modal>
            )}
        </>
    );
}
