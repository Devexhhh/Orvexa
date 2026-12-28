"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Loader from "@/components/ui/loader";
import FullScreenMessage from "@/components/ui/full-screen-message";
import SlowServerNote from "@/components/ui/slow-server-note";
import { returnToSignInStart } from "@/lib/auth/sign-in-history";
import { useAuthStore } from "@/store/auth.store";

export default function AuthCallbackPage() {
    const router = useRouter();
    const startedRef = useRef(false);

    useEffect(() => {
        // Once per visit: React runs effects twice in development
        if (startedRef.current) {
            return;
        }

        startedRef.current = true;

        const token = new URLSearchParams(window.location.search).get("token");

        if (!token) {
            router.replace("/login");
            return;
        }

        // The token must not stay in the browser history
        window.history.replaceState(null, "", window.location.pathname);

        useAuthStore
            .getState()
            .signIn(token)
            .then(() => {
                //
                // The page we return to opens the chats. Should the browser
                // refuse to go back, open them from here.
                //
                const returning = returnToSignInStart();

                setTimeout(() => router.replace("/"), returning ? 1500 : 0);
            });
    }, [router]);

    return (
        <FullScreenMessage>
            <Loader label="Signing you in" />
            <SlowServerNote />
        </FullScreenMessage>
    );
}
