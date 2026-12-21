import { create } from "zustand";

interface TypingState {
    //
    // roomId -> userIds currently typing
    //
    typingUsers: Record<string, string[]>;
    addTypingUser: (roomId: string, userId: string) => void;
    removeTypingUser: (roomId: string, userId: string) => void;
    reset: () => void;
}

export const useTypingStore = create<TypingState>((set) => ({
    typingUsers: {},

    addTypingUser: (roomId, userId) =>
        set((state) => {
            const current = state.typingUsers[roomId] || [];

            if (current.includes(userId)) {
                return state;
            }

            return {
                typingUsers: {
                    ...state.typingUsers,
                    [roomId]: [...current, userId],
                },
            };
        }),

    removeTypingUser: (roomId, userId) =>
        set((state) => ({
            typingUsers: {
                ...state.typingUsers,
                [roomId]: (state.typingUsers[roomId] || []).filter(
                    (id) => id !== userId,
                ),
            },
        })),

    reset: () => set({ typingUsers: {} }),
}));
