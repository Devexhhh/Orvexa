"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeftIcon, ArrowUDownLeftIcon, GitBranchIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { messagePreview } from "@/lib/chat/preview";
import { personColor } from "@/lib/chat/person-color";
import { glide, spring } from "@/lib/motion";
import { formatListTime } from "@/lib/utils/date";
import { LivingPanel as Panel, useLivingStore, useRoomDrifts, useRoomRelics } from "@/store/living.store";
import { Conversation } from "@/types/conversation";
import { Relic } from "@/types/living";
import { Button } from "../button";
import { MagicCard } from "../magic-card";
import DriftView from "./drift-view";
import { RELIC_KINDS, RelicGlyph } from "./relic-kinds";
import RelicView from "./relic-view";
import { useMessageDrop } from "./use-message-drop";

function DriftList({ room }: { room: Conversation }) {
    const drifts = useRoomDrifts(room.id);
    const sorted = [...drifts].sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));

    if (drifts.length === 0) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <GitBranchIcon size={40} weight="duotone" className="text-primary" />
                <p className="mt-3 font-serif text-2xl italic">No Drifts yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                    When part of the conversation wants its own space, open a message&apos;s menu and
                    choose Start a Drift.
                </p>
            </div>
        );
    }

    return (
        <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-4">
            {sorted.map((drift, index) => {
                const color = personColor(drift.id);

                return (
                    <motion.li
                        key={drift.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ ...spring, delay: index * 0.03 }}
                    >
                        <button
                            onClick={() => useLivingStore.getState().openPanel(room.id, { view: "drift", driftId: drift.id })}
                            className="relative block w-full overflow-hidden rounded-xl bg-card/80 p-3 pl-4 text-left ring-1 ring-border/60 transition-[background-color,translate] hover:-translate-y-px hover:bg-card"
                        >
                            <span className="absolute inset-y-0 left-0 w-1" style={{ background: color }} />
                            <span className="flex items-baseline justify-between gap-2">
                                <span className="truncate font-serif text-xl italic">{drift.title}</span>
                                <span className="shrink-0 text-xs text-muted-foreground">{formatListTime(drift.lastActivityAt)}</span>
                            </span>
                            <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                                from “{messagePreview(drift.originMessage)}”
                            </span>
                            <span className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                                <span>{drift.messageCount} {drift.messageCount === 1 ? "message" : "messages"}</span>
                                <span>{drift.participantIds.length} {drift.participantIds.length === 1 ? "person" : "people"}</span>
                                {drift.returnedCount > 0 && (
                                    <span className="flex items-center gap-0.5">
                                        <ArrowUDownLeftIcon size={12} />
                                        {drift.returnedCount} sent back
                                    </span>
                                )}
                                {drift.status === "SETTLED" && <span>Settled</span>}
                            </span>
                        </button>
                    </motion.li>
                );
            })}
        </ul>
    );
}

function RelicCard({ room, relic, index }: { room: Conversation; relic: Relic; index: number }) {
    const drop = useMessageDrop(room.id, relic);

    return (
        <motion.li
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: drop.over ? 1.03 : 1 }}
            transition={{ ...spring, delay: index * 0.03 }}
            {...drop.handlers}
        >
            <MagicCard
                gradientFrom="var(--primary)"
                gradientTo="var(--primary-deep)"
                gradientColor="color-mix(in oklab, var(--primary), transparent 85%)"
                className={`h-full rounded-2xl ${drop.over ? "ring-2 ring-primary" : ""}`}
            >
                <button
                    onClick={() => useLivingStore.getState().openPanel(room.id, { view: "relic", relicId: relic.id })}
                    className="flex h-full w-full flex-col gap-2 p-3 text-left"
                >
                    <motion.span layoutId={`relic-glyph-${relic.id}`} transition={glide} className="self-start">
                        <RelicGlyph type={relic.type} size={34} dim={relic.status === "ARCHIVED"} />
                    </motion.span>
                    <span className="line-clamp-2 font-serif text-lg leading-tight">{relic.title}</span>
                    <span className="mt-auto text-xs text-muted-foreground">
                        {RELIC_KINDS[relic.type].name} · {relic.items.length} {relic.items.length === 1 ? "message" : "messages"}
                        {relic.status === "COMPLETED" && " · completed"}
                    </span>
                </button>
            </MagicCard>
        </motion.li>
    );
}

function RelicList({ room }: { room: Conversation }) {
    const relics = useRoomRelics(room.id);
    const current = relics.filter((relic) => relic.status !== "ARCHIVED");
    const archived = relics.filter((relic) => relic.status === "ARCHIVED");

    if (relics.length === 0) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <RelicGlyph type="MEMORY" size={44} />
                <p className="mt-3 font-serif text-2xl">Nothing kept yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                    Relics hold what this chat should not lose: a plan, a decision, a memory.
                    Drag a message here to start one.
                </p>
                <Button className="mt-4" onClick={() => useLivingStore.getState().startRelic({ roomId: room.id, messageIds: [] })}>
                    <PlusIcon />
                    Make a Relic
                </Button>
            </div>
        );
    }

    return (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            <ul className="grid grid-cols-2 gap-2">
                {current.map((relic, index) => (
                    <RelicCard key={relic.id} room={room} relic={relic} index={index} />
                ))}
            </ul>
            {archived.length > 0 && (
                <details className="mt-4">
                    <summary className="cursor-pointer text-sm text-muted-foreground">{archived.length} archived</summary>
                    <ul className="mt-2 grid grid-cols-2 gap-2">
                        {archived.map((relic, index) => (
                            <RelicCard key={relic.id} room={room} relic={relic} index={index} />
                        ))}
                    </ul>
                </details>
            )}
        </div>
    );
}

const TABS = [
    { view: "drifts", label: "Drifts" },
    { view: "relics", label: "Relics" },
] as const;

//
// The space beside the chat where Drifts and Relics open. A column on wide
// screens, a sheet over the side of the chat on tablets and small laptops,
// and over all of it on phones.
//
export default function LivingPanel({ room }: { room: Conversation }) {
    const panel = useLivingStore((state) => state.panel[room.id] ?? null);
    const drifts = useRoomDrifts(room.id);
    const relics = useRoomRelics(room.id);
    const open = (next: Panel | null) => useLivingStore.getState().openPanel(room.id, next);

    const drift = panel?.view === "drift" ? drifts.find((entry) => entry.id === panel.driftId) : undefined;
    const relic = panel?.view === "relic" ? relics.find((entry) => entry.id === panel.relicId) : undefined;
    const section = panel?.view === "drift" || panel?.view === "drifts" ? "drifts" : "relics";
    const detail = !!drift || !!relic;

    useEffect(() => {
        if (!panel) {
            return;
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !document.querySelector("[role=dialog]")) {
                useLivingStore.getState().openPanel(room.id, null);
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);
    }, [panel, room.id]);

    return (
        <AnimatePresence>
            {panel && (
                <motion.aside
                    key="living-panel"
                    initial={{ opacity: 0, x: 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 40 }}
                    transition={spring}
                    aria-label={section === "drifts" ? "Drifts" : "Relics"}
                    className="fixed top-0 right-0 z-40 flex h-(--app-height,100dvh) w-full flex-col bg-sheet/95 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] backdrop-blur-2xl max-md:pl-[env(safe-area-inset-left)] md:w-104 md:border-l md:shadow-2xl md:shadow-black/40 xl:static xl:z-auto xl:my-2 xl:mr-2 xl:h-auto xl:w-96 xl:shrink-0 xl:rounded-2xl xl:border xl:bg-sheet/80 xl:pt-0 xl:shadow-none 2xl:w-104"
                >
                    <div className="flex items-center gap-1 px-2 py-2">
                        {detail ? (
                            <Button variant="ghost" size="sm" onClick={() => open({ view: section })}>
                                <ArrowLeftIcon />
                                {section === "drifts" ? "All Drifts" : "All Relics"}
                            </Button>
                        ) : (
                            <div role="tablist" className="flex gap-0.5 rounded-lg bg-muted/70 p-0.5">
                                {TABS.map((tab) => (
                                    <button
                                        key={tab.view}
                                        role="tab"
                                        aria-selected={section === tab.view}
                                        onClick={() => open({ view: tab.view })}
                                        className="relative rounded-md px-3 py-1 text-sm font-medium"
                                    >
                                        {section === tab.view && (
                                            <motion.span layoutId="living-tab" transition={glide} className="absolute inset-0 rounded-md bg-sheet shadow-sm" />
                                        )}
                                        <span className="relative">
                                            {tab.label}
                                            <span className="ml-1 text-muted-foreground tabular-nums">
                                                {tab.view === "drifts" ? drifts.length : relics.length}
                                            </span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                        <span className="flex-1" />
                        {section === "relics" && !detail && relics.length > 0 && (
                            <Button size="sm" variant="outline" onClick={() => useLivingStore.getState().startRelic({ roomId: room.id, messageIds: [] })}>
                                <PlusIcon />
                                New
                            </Button>
                        )}
                        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={() => open(null)}>
                            <XIcon />
                        </Button>
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={drift?.id ?? relic?.id ?? section}
                            initial={{ opacity: 0, x: detail ? 24 : -24 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: detail ? -24 : 24 }}
                            transition={spring}
                            className="flex min-h-0 flex-1 flex-col"
                        >
                            {drift ? (
                                <DriftView room={room} drift={drift} />
                            ) : relic ? (
                                <RelicView room={room} relic={relic} />
                            ) : section === "drifts" ? (
                                <DriftList room={room} />
                            ) : (
                                <RelicList room={room} />
                            )}
                        </motion.div>
                    </AnimatePresence>
                </motion.aside>
            )}
        </AnimatePresence>
    );
}
