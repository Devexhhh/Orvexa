import { create } from "zustand";
import { Message } from "@/types/message";

//
// Unsent text and the message being replied to, per room,
// so switching conversations does not lose them
//
interface ComposerState {
    drafts: Record<string, string>;
    replyingTo: Record<string, Message | null>;
    setDraft: (roomId: string, text: string) => void;
    setReplyingTo: (roomId: string, message: Message | null) => void;
    reset: () => void;
}

export const useComposerStore = create<ComposerState>((set) => ({
    drafts: {},
    replyingTo: {},

    setDraft: (roomId, text) =>
        set((state) => ({ drafts: { ...state.drafts, [roomId]: text } })),

    setReplyingTo: (roomId, message) =>
        set((state) => ({
            replyingTo: { ...state.replyingTo, [roomId]: message },
        })),

    reset: () => set({ drafts: {}, replyingTo: {} }),
}));
