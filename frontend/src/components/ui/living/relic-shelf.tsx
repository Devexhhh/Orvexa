"use client";

import { AnimatePresence, motion } from "motion/react";
import { PlusIcon } from "@phosphor-icons/react";
import { spring } from "@/lib/motion";
import { useLivingStore, useRoomRelics } from "@/store/living.store";
import { Relic } from "@/types/living";
import { RelicGlyph } from "./relic-kinds";
import { useMessageDrop } from "./use-message-drop";

function Token({ roomId, relic }: { roomId: string; relic: Relic }) {
    const drop = useMessageDrop(roomId, relic);

    return (
        <motion.button
            layout
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: drop.over ? 1.08 : 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={spring}
            {...drop.handlers}
            onClick={() => useLivingStore.getState().openPanel(roomId, { view: "relic", relicId: relic.id })}
            title={`${relic.title}: ${relic.items.length} ${relic.items.length === 1 ? "message" : "messages"}`}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border bg-card/70 py-0.5 pr-2.5 pl-0.5 text-xs backdrop-blur pointer-coarse:py-1 pointer-coarse:pl-1 transition-[border-color,box-shadow] ${drop.over ? "border-primary shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary),transparent_80%)]" : "hover:border-primary/50"} ${relic.status === "COMPLETED" ? "opacity-75" : ""}`}
        >
            <RelicGlyph type={relic.type} size={22} />
            <span className="max-w-36 truncate font-serif text-sm">{relic.title}</span>
            <span className="text-muted-foreground tabular-nums">{relic.items.length}</span>
        </motion.button>
    );
}

function NewRelicSlot({ roomId, dragging }: { roomId: string; dragging: boolean }) {
    const drop = useMessageDrop(roomId);

    return (
        <motion.button
            layout
            transition={spring}
            {...drop.handlers}
            onClick={() => useLivingStore.getState().startRelic({ roomId, messageIds: [] })}
            className={`flex shrink-0 items-center gap-1 rounded-full border border-dashed px-2.5 py-1 text-xs pointer-coarse:py-2 text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground ${drop.over ? "border-primary bg-primary/10 text-foreground" : ""}`}
        >
            <PlusIcon size={12} weight="bold" />
            {dragging ? "Drop for a new Relic" : "New Relic"}
        </motion.button>
    );
}

//
// The room's Relics as a row of objects under the header. While a message
// is being dragged it opens up, so every Relic becomes a place to drop it.
//
export default function RelicShelf({ roomId }: { roomId: string }) {
    const relics = useRoomRelics(roomId).filter((relic) => relic.status !== "ARCHIVED");
    const dragging = useLivingStore((state) => !!state.dragging && state.dragging.roomId === roomId);
    const visible = relics.length > 0 || dragging;

    return (
        <AnimatePresence initial={false}>
            {visible && (
                <motion.div
                    key="shelf"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={spring}
                    className="overflow-hidden border-b"
                    aria-label="Relics in this chat"
                >
                    <div
                        className={`flex items-center gap-1.5 overflow-x-auto overscroll-x-contain px-4 py-1.5 [scrollbar-width:none] ${dragging ? "bg-primary/5" : ""}`}
                    >
                        <AnimatePresence initial={false}>
                            {relics.map((relic) => (
                                <Token key={relic.id} roomId={roomId} relic={relic} />
                            ))}
                        </AnimatePresence>
                        <NewRelicSlot roomId={roomId} dragging={dragging} />
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
