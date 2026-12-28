"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import ChatLayout from "@/components/ui/chat/chat-layout";
import { Button } from "@/components/ui/button";
import Loader from "@/components/ui/loader";
import FullScreenMessage from "@/components/ui/full-screen-message";
import SlowServerNote from "@/components/ui/slow-server-note";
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
                <Button className="mt-4" onClick={() => window.location.reload()}>
                    Try again
                </Button>
            </FullScreenMessage>
        );
    }

    if (status !== "signed-in") {
        return (
            <FullScreenMessage>
                <Loader label="Loading your conversations" />
                <SlowServerNote />
            </FullScreenMessage>
        );
    }

    return <ChatLayout />;
}
