"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import ChatLayout from "@/components/ui/chat/chat-layout";
import FullScreenMessage from "@/components/ui/full-screen-message";
import { useAuthStore } from "@/store/auth.store";

export default function HomePage() {
    const router = useRouter();
    const status = useAuthStore((state) => state.status);

    useEffect(() => {
        if (status === "signed-out") {
            router.replace("/login");
        }
    }, [status, router]);

    if (status === "unreachable") {
        return (
            <FullScreenMessage>
                <p>Orvexa can&apos;t reach its server. Check your connection, then try again.</p>
                <button
                    onClick={() => window.location.reload()}
                    className="mt-4 rounded-lg bg-brand px-4 py-2 font-medium text-on-brand"
                >
                    Try again
                </button>
            </FullScreenMessage>
        );
    }

    if (status !== "signed-in") {
        return <FullScreenMessage>Loading your conversations…</FullScreenMessage>;
    }

    return <ChatLayout />;
}
