import { create } from "zustand";

interface PresenceState {
    onlineUsers: string[];

    // Online, but none of their tabs or devices is in use
    awayUsers: string[];
    setOnlineUsers: (users: string[], away?: string[]) => void;
    addOnlineUser: (userId: string) => void;
    removeOnlineUser: (userId: string) => void;
    setAway: (userId: string, away: boolean) => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
    onlineUsers: [],
    awayUsers: [],

    setOnlineUsers: (users, away = []) =>
        set({
            onlineUsers: users,
            awayUsers: away,
        }),

    // A new connection is always in use
    addOnlineUser: (userId) =>
        set((state) => ({
            onlineUsers: [...new Set([...state.onlineUsers, userId])],
            awayUsers: state.awayUsers.filter((id) => id !== userId),
        })),

    removeOnlineUser: (userId) =>
        set((state) => ({
            onlineUsers: state.onlineUsers.filter((id) => id !== userId),
            awayUsers: state.awayUsers.filter((id) => id !== userId),
        })),

    setAway: (userId, away) =>
        set((state) => ({
            awayUsers: away
                ? [...new Set([...state.awayUsers, userId])]
                : state.awayUsers.filter((id) => id !== userId),
        })),
}));

export type PresenceStatus = "online" | "away" | "offline";

export function presenceOf(state: PresenceState, userId?: string): PresenceStatus {
    if (!userId || !state.onlineUsers.includes(userId)) {
        return "offline";
    }

    return state.awayUsers.includes(userId) ? "away" : "online";
}

export function useUserPresence(userId?: string) {
    return usePresenceStore((state) => presenceOf(state, userId));
}
