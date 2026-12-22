"use client";

import { motion } from "motion/react";
import { ArrowUDownLeftIcon } from "@phosphor-icons/react";
import { personColor } from "@/lib/chat/person-color";
import { spring } from "@/lib/motion";
import { useLivingStore } from "@/store/living.store";
import { Drift } from "@/types/living";
import { Message } from "@/types/message";

//
// The Drifts that branched off a message, drawn as threads leaving it.
// Each thread opens its Drift.
//
export function DriftThreads({ drifts, isOwn }: { drifts: Drift[]; isOwn: boolean }) {
    if (drifts.length === 0) {
        return null;
    }

    const open = (drift: Drift) =>
        useLivingStore.getState().openPanel(drift.roomId, { view: "drift", driftId: drift.id });

    return (
        <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
            className={`mt-1 flex flex-col gap-0.5 ${isOwn ? "items-end" : "items-start"}`}
        >
            {drifts.map((drift, index) => {
                const color = personColor(drift.id);
                const last = index === drifts.length - 1;

                return (
                    <button
                        key={drift.id}
                        onClick={() => open(drift)}
                        className={`group/thread flex items-center gap-2 text-left ${isOwn ? "flex-row-reverse" : ""}`}
                    >
                        {/* A short curve leaving the bubble */}
                        <svg
                            aria-hidden
                            width="22"
                            height="22"
                            viewBox="0 0 22 22"
                            className={`shrink-0 ${isOwn ? "-scale-x-100" : ""}`}
                        >
                            <path
                                d={last ? "M5 0 V7 Q5 15 13 15 H22" : "M5 0 V22 M5 7 Q5 15 13 15 H22"}
                                fill="none"
                                style={{ stroke: color }}
                                strokeWidth="1.6"
                                strokeLinecap="round"
                                opacity="0.7"
                            />
                        </svg>
                        <span
                            className="flex min-w-0 items-center gap-2 rounded-full border bg-card/80 py-0.5 pr-2.5 pl-1.5 text-xs shadow-xs backdrop-blur transition-[border-color,translate] group-hover/thread:-translate-y-px"
                            style={{ borderColor: `color-mix(in oklab, ${color}, transparent 55%)` }}
                        >
                            <span
                                className={`size-2 shrink-0 rounded-full ${drift.status === "ACTIVE" ? "animate-pulse" : "opacity-50"}`}
                                style={{ background: color }}
                            />
                            <span className="max-w-48 truncate font-serif text-sm italic">{drift.title}</span>
                            <span className="text-muted-foreground tabular-nums">
                                {drift.messageCount} {drift.messageCount === 1 ? "message" : "messages"}
                            </span>
                            {drift.returnedCount > 0 && (
                                <span className="flex items-center gap-0.5 text-muted-foreground">
                                    <ArrowUDownLeftIcon size={12} />
                                    {drift.returnedCount}
                                </span>
                            )}
                            {drift.status === "SETTLED" && <span className="text-muted-foreground">settled</span>}
                        </span>
                    </button>
                );
            })}
        </motion.div>
    );
}

//
// Top of a message that came back from a Drift
//
export function ReturnedFrom({ message, isOwn }: { message: Message; isOwn: boolean }) {
    const source = message.returnedFrom;

    if (!source) {
        return null;
    }

    const drift = source.drift;

    return (
        <button
            disabled={!drift}
            onClick={() =>
                drift &&
                useLivingStore.getState().openPanel(message.roomId, { view: "drift", driftId: drift.id })
            }
            className={`mt-0.5 mb-1 flex w-full items-center gap-1.5 rounded-md text-left text-xs ${isOwn ? "text-primary-foreground/85" : "text-muted-foreground"} enabled:hover:underline`}
        >
            <ArrowUDownLeftIcon size={13} weight="bold" className="shrink-0" />
            <span className="truncate">
                Returned from{" "}
                <span className="font-serif text-sm italic">{drift?.title ?? "a Drift"}</span>
                {source.sender.id !== message.senderId && <> · written by {source.sender.username}</>}
            </span>
        </button>
    );
}
