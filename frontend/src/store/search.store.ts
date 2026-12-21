import { create } from "zustand";

interface SearchState {
    // The chat being searched, or null when the find bar is closed
    roomId: string | null;
    query: string;
    // Matching message ids, newest first
    matches: string[];
    // More matches exist than were returned
    capped: boolean;
    searching: boolean;
    // Position in matches; 0 is the newest
    index: number;
    open: (roomId: string) => void;
    close: () => void;
    setQuery: (query: string) => void;
    setMatches: (matches: string[], capped: boolean) => void;
    setSearching: (searching: boolean) => void;
    // +1 goes to an older match, -1 to a newer one; wraps around
    step: (delta: number) => void;
}

const empty = { query: "", matches: [], capped: false, searching: false, index: 0 };

export const useSearchStore = create<SearchState>((set) => ({
    roomId: null,
    ...empty,

    open: (roomId) =>
        set((state) => (state.roomId === roomId ? state : { roomId, ...empty })),

    close: () => set({ roomId: null, ...empty }),

    setQuery: (query) => set({ query }),

    setMatches: (matches, capped) => set({ matches, capped, index: 0, searching: false }),

    setSearching: (searching) => set({ searching }),

    step: (delta) =>
        set((state) =>
            state.matches.length === 0
                ? state
                : {
                    index:
                        (state.index + delta + state.matches.length) % state.matches.length,
                },
        ),
}));
