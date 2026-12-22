"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/auth.store";

export default function AuthProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    useEffect(() => {
        const { signIn, signOut } = useAuthStore.getState();

        //
        // Going back can bring a page back exactly as it was left, such as
        // the sign-in page from before signing in: bring it up to date
        //
        const onPageShow = (event: PageTransitionEvent) => {
            const token = localStorage.getItem("token");

            if (event.persisted && token && useAuthStore.getState().status !== "signed-in") {
                signIn(token);
            }
        };

        window.addEventListener("pageshow", onPageShow);

        const cleanUp = () => window.removeEventListener("pageshow", onPageShow);

        //
        // The OAuth callback page signs in with a fresh token itself
        //
        if (window.location.pathname === "/auth/callback") {
            return cleanUp;
        }

        const token = localStorage.getItem("token");

        if (token) {
            signIn(token);
        } else {
            signOut();
        }

        return cleanUp;
    }, []);

    return children;
}
