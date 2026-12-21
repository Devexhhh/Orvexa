"use client";

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import {
    CaretDownIcon,
    CaretUpIcon,
    MagnifyingGlassIcon,
    XIcon,
} from "@phosphor-icons/react";
import { glide } from "@/lib/motion";
import { searchMessages } from "@/services/message.service";
import { useSearchStore } from "@/store/search.store";

const DEBOUNCE_MS = 250;

export const CHAT_SEARCH_INPUT_ID = "chat-search-input";

const stepClass =
    "flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40";

//
// Find in this chat: searches the whole history on the server, then
// steps through the matches from newest to oldest
//
export default function ChatSearch({ roomId }: { roomId: string }) {
    const query = useSearchStore((state) => state.query);
    const matches = useSearchStore((state) => state.matches);
    const index = useSearchStore((state) => state.index);
    const capped = useSearchStore((state) => state.capped);
    const searching = useSearchStore((state) => state.searching);
    const { setQuery, setMatches, setSearching, step, close } = useSearchStore.getState();
    const latest = useRef(0);

    useEffect(() => {
        const text = query.trim();
        const request = ++latest.current;

        if (!text) {
            setMatches([], false);
            return;
        }

        setSearching(true);

        const timer = setTimeout(() => {
            searchMessages(roomId, text)
                .then((result) => {
                    if (request === latest.current) {
                        setMatches(result.matches, result.capped);
                    }
                })
                .catch(() => {
                    if (request === latest.current) {
                        setSearching(false);
                        toast.error("Search failed. Try again.", { id: "search" });
                    }
                });
        }, DEBOUNCE_MS);

        return () => clearTimeout(timer);
    }, [query, roomId, setMatches, setSearching]);

    let status = "";

    if (query.trim()) {
        if (searching) {
            status = "Searching…";
        } else if (matches.length === 0) {
            status = "No matches";
        } else {
            status = `${index + 1} of ${matches.length}${capped ? "+" : ""}`;
        }
    }

    return (
        <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={glide}
            className="overflow-hidden border-b"
        >
            <div role="search" className="flex items-center gap-1.5 px-3 py-2">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-accent/70 px-3 ring-link/40 transition-shadow focus-within:ring-2">
                    <MagnifyingGlassIcon size={16} className="shrink-0 text-muted-foreground" />
                    <input
                        id={CHAT_SEARCH_INPUT_ID}
                        autoFocus
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                step(event.shiftKey ? -1 : 1);
                            } else if (event.key === "Escape") {
                                close();
                            }
                        }}
                        placeholder="Search in this chat"
                        aria-label="Search in this chat"
                        className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                    />
                    <span aria-live="polite" className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {status}
                    </span>
                </label>
                <button
                    onClick={() => step(1)}
                    disabled={matches.length < 2}
                    aria-label="Older match"
                    title="Older match (Enter)"
                    className={stepClass}
                >
                    <CaretUpIcon size={16} weight="bold" />
                </button>
                <button
                    onClick={() => step(-1)}
                    disabled={matches.length < 2}
                    aria-label="Newer match"
                    title="Newer match (Shift+Enter)"
                    className={stepClass}
                >
                    <CaretDownIcon size={16} weight="bold" />
                </button>
                <button onClick={close} aria-label="Close search" title="Close (Esc)" className={stepClass}>
                    <XIcon size={16} weight="bold" />
                </button>
            </div>
        </motion.div>
    );
}
