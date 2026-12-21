"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";
import Avatar from "../avatar";

//
// Three dots that bob one after another
//
export function TypingDots({ className }: { className?: string }) {
    return (
        <span aria-hidden className={cn("inline-flex items-center gap-[3px]", className)}>
            {[0, 1, 2].map((index) => (
                <motion.span
                    key={index}
                    className="size-1 rounded-full bg-current"
                    animate={{ y: [0, -3, 0], opacity: [0.45, 1, 0.45] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: index * 0.15, ease: "easeInOut" }}
                />
            ))}
        </span>
    );
}

interface Typist {
    id: string;
    username: string;
    avatar?: string | null;
}

//
// "Who is typing" names: Asha / Asha and Ben / 3 people
//
export function typingLabel(typists: { username: string }[]) {
    if (typists.length === 1) {
        return `${typists[0].username} is typing`;
    }

    if (typists.length === 2) {
        return `${typists[0].username} and ${typists[1].username} are typing`;
    }

    return `${typists.length} people are typing`;
}

//
// A bubble at the end of the conversation while others are typing
//
export function TypingBubble({ typists }: { typists: Typist[] }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.9, transition: { duration: 0.15 } }}
            transition={spring}
            style={{ transformOrigin: "0% 100%" }}
            className="mt-3 flex items-end gap-2"
            aria-hidden
        >
            <span className="flex -space-x-2">
                {typists.slice(0, 3).map((typist) => (
                    <span key={typist.id} className="rounded-full ring-2 ring-sheet">
                        <Avatar id={typist.id} name={typist.username} src={typist.avatar} size={28} />
                    </span>
                ))}
            </span>
            <span className="flex h-8 items-center rounded-2xl rounded-bl-md bg-card/90 px-3.5 text-muted-foreground shadow-xs ring-1 ring-border/60">
                <TypingDots className="[&>span]:size-1.5" />
            </span>
        </motion.div>
    );
}
