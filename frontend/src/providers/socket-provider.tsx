"use client";

import { useEffect } from "react";
import { usePresenceReporter } from "@/hooks/usePresenceReporter";
import { connectSocket, disconnectSocket } from "@/lib/socket/socketClient";
import { useAuthStore } from "@/store/auth.store";

export default function SocketProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const token = useAuthStore((state) => state.token);

    usePresenceReporter();

    useEffect(() => {
        if (!token) {
            return;
        }

        connectSocket(token);

        return () => {
            disconnectSocket();
        };
    }, [token]);

    return children;
}
