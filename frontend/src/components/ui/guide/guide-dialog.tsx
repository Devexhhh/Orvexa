"use client";

import { useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeftIcon, ArrowRightIcon, LightbulbIcon } from "@phosphor-icons/react";
import { Button } from "../button";
import { Dialog, DialogDescription, DialogPopup, DialogTitle } from "../dialog";
import { GUIDE_TOPICS } from "./guide-topics";

//
// Whether this person has opened the Guide yet; until then its button
// carries a small dot
//
const SEEN_KEY = "guide-seen";
const SEEN_EVENT = "guide-seen-change";

function subscribe(onChange: () => void) {
    window.addEventListener(SEEN_EVENT, onChange);
    window.addEventListener("storage", onChange);

    return () => {
        window.removeEventListener(SEEN_EVENT, onChange);
        window.removeEventListener("storage", onChange);
    };
}

export function useGuideSeen() {
    return useSyncExternalStore(
        subscribe,
        () => localStorage.getItem(SEEN_KEY) === "yes",
        () => true,
    );
}

export function markGuideSeen() {
    localStorage.setItem(SEEN_KEY, "yes");
    window.dispatchEvent(new Event(SEEN_EVENT));
}

export default function GuideDialog({ onClose }: { onClose: () => void }) {
    const [index, setIndex] = useState(0);
    const topic = GUIDE_TOPICS[index];
    const previous = GUIDE_TOPICS[index - 1];
    const next = GUIDE_TOPICS[index + 1];

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogPopup className="h-[min(42rem,calc(100dvh-3rem))] overflow-hidden sm:max-w-3xl">
                <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
                    {/* Topics: a column beside the page, or a row above it on phones */}
                    <nav
                        aria-label="Guide topics"
                        className="shrink-0 border-b sm:w-56 sm:border-r sm:border-b-0 sm:bg-muted/30"
                    >
                        <div className="px-5 pt-5 pb-3 sm:px-4">
                            <DialogTitle className="font-serif text-2xl font-normal">Guide</DialogTitle>
                            <DialogDescription className="text-xs">Everything you can do in Orvexa.</DialogDescription>
                        </div>
                        <ul className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none] sm:flex-col sm:overflow-visible sm:px-2">
                            {GUIDE_TOPICS.map((entry, position) => {
                                const current = position === index;

                                return (
                                    <li key={entry.id} className="shrink-0">
                                        <button
                                            onClick={() => setIndex(position)}
                                            aria-current={current ? "page" : undefined}
                                            className={`relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${current ? "text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
                                        >
                                            {current && (
                                                <motion.span
                                                    layoutId="guide-topic"
                                                    className="absolute inset-0 rounded-lg bg-card shadow-sm ring-1 ring-border"
                                                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                                                />
                                            )}
                                            <entry.Icon
                                                weight={current ? "fill" : "regular"}
                                                className={`relative size-4.5 shrink-0 ${current ? "text-primary" : ""}`}
                                            />
                                            <span className="relative whitespace-nowrap">{entry.name}</span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>

                    <div className="flex min-h-0 flex-1 flex-col">
                        <div className="min-h-0 flex-1 overflow-y-auto">
                            <AnimatePresence mode="wait" initial={false}>
                                <motion.article
                                    key={topic.id}
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    transition={{ duration: 0.18, ease: "easeOut" }}
                                    className="px-6 pt-6 pb-8 sm:px-8 sm:pt-8"
                                >
                                    <span className="flex size-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                                        <topic.Icon weight="duotone" className="size-6" />
                                    </span>
                                    <h3 className="mt-4 font-serif text-3xl leading-tight">{topic.name}</h3>
                                    <p className="mt-1 text-sm text-muted-foreground">{topic.lead}</p>
                                    <p className="mt-4 max-w-prose text-sm leading-relaxed">{topic.about}</p>

                                    <ol className="mt-6 space-y-0">
                                        {topic.steps.map((step, position) => (
                                            <li key={step.title} className="relative flex gap-4 pb-5 last:pb-0">
                                                {/* The line joining one step to the next */}
                                                {position < topic.steps.length - 1 && (
                                                    <span aria-hidden className="absolute top-7 bottom-0 left-3.5 w-px bg-border" />
                                                )}
                                                <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full border bg-card text-xs font-semibold tabular-nums">
                                                    {position + 1}
                                                </span>
                                                <div className="min-w-0 pt-0.5">
                                                    <p className="text-sm font-semibold">{step.title}</p>
                                                    <p className="mt-0.5 max-w-prose text-sm leading-relaxed text-muted-foreground">
                                                        {step.body}
                                                    </p>
                                                </div>
                                            </li>
                                        ))}
                                    </ol>

                                    {topic.tips && (
                                        <div className="mt-6 space-y-2 rounded-xl border bg-muted/40 p-4">
                                            {topic.tips.map((tip) => (
                                                <p key={tip} className="flex gap-2.5 text-sm leading-relaxed">
                                                    <LightbulbIcon weight="duotone" className="mt-0.5 size-4 shrink-0 text-primary" />
                                                    {tip}
                                                </p>
                                            ))}
                                        </div>
                                    )}
                                </motion.article>
                            </AnimatePresence>
                        </div>

                        <footer className="flex shrink-0 items-center justify-between gap-2 border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                            {previous ? (
                                <Button variant="ghost" size="sm" onClick={() => setIndex(index - 1)}>
                                    <ArrowLeftIcon />
                                    {previous.name}
                                </Button>
                            ) : (
                                <span />
                            )}
                            {next ? (
                                <Button size="sm" onClick={() => setIndex(index + 1)}>
                                    {next.name}
                                    <ArrowRightIcon />
                                </Button>
                            ) : (
                                <Button size="sm" onClick={onClose}>
                                    Start chatting
                                </Button>
                            )}
                        </footer>
                    </div>
                </div>
            </DialogPopup>
        </Dialog>
    );
}
