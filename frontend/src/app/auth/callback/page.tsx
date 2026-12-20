"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Loader from "@/components/ui/loader";
import FullScreenMessage from "@/components/ui/full-screen-message";
import { useAuthStore } from "@/store/auth.store";

export default function AuthCallbackPage() {
    const router = useRouter();

    useEffect(() => {
        const token = new URLSearchParams(window.location.search).get("token");

        if (!token) {
            router.replace("/login");
            return;
        }

        //
        // replace(), so the token does not stay in the browser history
        //
        useAuthStore
            .getState()
            .signIn(token)
            .then(() => router.replace("/"));
    }, [router]);

    return (
        <FullScreenMessage>
            <Loader label="Signing you in" />
        </FullScreenMessage>
    );
}
