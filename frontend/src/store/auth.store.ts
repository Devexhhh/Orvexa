import { useLivingStore } from "./living.store";
import { create } from "zustand";
import { isAxiosError } from "axios";
import { api } from "@/lib/api/client";
import { waitForServer } from "@/lib/api/wait-for-server";
import { getCurrentUser } from "@/services/auth.service";
import { useComposerStore } from "./composer.store";
import { useMessageStore } from "./message.store";
import { useNotificationStore } from "./notification.store";
import { useRoomStore } from "./room.store";

export interface User {
    id: string;
    username: string;
    email: string;
    avatar?: string | null;
}

interface AuthState {
    status: "loading" | "signed-in" | "signed-out" | "unreachable";
    token: string | null;
    user: User | null;

    signIn: (token: string) => Promise<void>;
    signOut: () => void;
    updateUser: (changes: Partial<User>) => void;
}

function isUnauthorized(error: unknown) {
    return isAxiosError(error) && error.response?.status === 401;
}

export const useAuthStore = create<AuthState>((set) => ({
    status: "loading",
    token: null,
    user: null,

    signIn: async (token) => {
        localStorage.setItem("token", token);

        // Signing out, or in as someone else, during the wait wins
        const stillWanted = () => localStorage.getItem("token") === token;

        try {
            const user = await waitForServer(getCurrentUser, stillWanted);

            if (stillWanted()) {
                set({ status: "signed-in", token, user });
            }
        } catch (error) {
            if (!isUnauthorized(error) && stillWanted()) {
                set({ status: "unreachable" });
            }
        }
    },

    updateUser: (changes) =>
        set((state) => ({
            user: state.user && { ...state.user, ...changes },
        })),

    //
    // Also clears everything that belongs to this account,
    // so the next person to sign in here never sees it
    //
    signOut: () => {
        localStorage.removeItem("token");
        sessionStorage.clear();
        useRoomStore.getState().reset();
        useMessageStore.getState().reset();
        useNotificationStore.getState().reset();
        useComposerStore.getState().reset();
        useLivingStore.getState().reset();
        set({ status: "signed-out", token: null, user: null });
    },
}));

//
// The session can expire at any time, so any 401 signs out
//
api.interceptors.response.use(undefined, (error) => {
    if (isUnauthorized(error)) {
        useAuthStore.getState().signOut();
    }

    return Promise.reject(error);
});
