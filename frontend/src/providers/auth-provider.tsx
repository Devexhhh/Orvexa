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
        // The OAuth callback page signs in with a fresh token itself
        //
        if (window.location.pathname === "/auth/callback") {
            return;
        }

        const token = localStorage.getItem("token");

        if (token) {
            signIn(token);
        } else {
            signOut();
        }
    }, []);

    return children;
}
