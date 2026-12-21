"use client";

import { useEffect } from "react";
import toast from "react-hot-toast";
import { getConversations } from "@/services/room.service";
import { getNotifications } from "@/services/notification.service";
import { useNotificationStore } from "@/store/notification.store";
import { useRoomStore } from "@/store/room.store";
import { useSocketStore } from "@/store/socket.store";

//
// Loads the sidebar and notifications on the first render, and again
// after every reconnect to catch up on anything missed while offline
//
export default function useConversationSync() {
    const connected = useSocketStore((state) => state.connected);

    useEffect(() => {
        //
        // The connection just dropped: wait for it to come back
        //
        if (!connected && useRoomStore.getState().loaded) {
            return;
        }

        getConversations()
            .then(useRoomStore.getState().setRooms)
            .catch(() =>
                toast.error("Your conversations could not be loaded", { id: "sync" }),
            );

        getNotifications()
            .then(useNotificationStore.getState().setNotifications)
            .catch(console.error);
    }, [connected]);
}
