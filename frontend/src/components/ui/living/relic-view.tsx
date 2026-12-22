"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import toast from "react-hot-toast";
import {
    ArchiveIcon,
    ArrowCounterClockwiseIcon,
    CalendarBlankIcon,
    CheckCircleIcon,
    CheckIcon,
    GitBranchIcon,
    MapPinIcon,
    PencilSimpleIcon,
    PlusIcon,
    SealCheckIcon,
    XIcon,
} from "@phosphor-icons/react";
import { apiErrorMessage } from "@/lib/api/client";
import { messagePreview } from "@/lib/chat/preview";
import { jumpToMessage } from "@/lib/living/jump";
import { glide, spring } from "@/lib/motion";
import { formatListTime } from "@/lib/utils/date";
import { relicApi } from "@/services/living.service";
import { useAuthStore } from "@/store/auth.store";
import { useLivingStore } from "@/store/living.store";
import { Conversation } from "@/types/conversation";
import { Relic } from "@/types/living";
import { AnimatedCircularProgressBar } from "../animated-circular-progress-bar";
import Avatar from "../avatar";
import { Button } from "../button";
import { Input } from "../input";
import ConfirmDialog from "../modals/confirm-dialog";
import { NumberTicker } from "../number-ticker";
import { RELIC_KINDS, RelicGlyph } from "./relic-kinds";
import { useMessageDrop } from "./use-message-drop";

const STATUS_LABEL = { ACTIVE: "Active", COMPLETED: "Completed", ARCHIVED: "Archived" } as const;

function describeActivity(type: string, data?: Record<string, string | null> | null) {
    switch (type) {
        case "created": return "made this Relic";
        case "item_added": return "added a message";
        case "item_removed": return "took a message out";
        case "voted": return "voted";
        case "decided": return `confirmed “${data?.decision}”`;
        case "task_added": return `added “${data?.label}”`;
        case "task_done": return `finished “${data?.label}”`;
        case "task_undone": return `reopened “${data?.label}”`;
        case "joined": return "is in";
        case "left": return "dropped out";
        case "renamed": return "renamed it";
        case "archived": return "archived it";
        case "restored": return "brought it back";
        case "completed": return "completed it";
        case "evolved": return "turned the plan into a memory";
        default: return "changed the details";
    }
}

//
// Run a change, report failures; the result arrives over the socket too
//
async function act(promise: Promise<Relic>, failure: string) {
    try {
        useLivingStore.getState().upsertRelic(await promise);
        return true;
    } catch (error) {
        toast.error(apiErrorMessage(error, failure));
        return false;
    }
}

function Decision({ room, relic }: { room: Conversation; relic: Relic }) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const [confirming, setConfirming] = useState<string | null>(null);
    const { options = [], question, decidedOptionId, decidedById } = relic.metadata;
    const total = relic.votes.length;
    const mine = relic.votes.find((vote) => vote.userId === currentUserId)?.optionId;
    const open = relic.status === "ACTIVE";
    const confirmer = room.members.find((member) => member.id === decidedById);

    return (
        <section className="mt-4">
            {question && <p className="font-medium">{question}</p>}
            <ul className="mt-2.5 space-y-2">
                {options.map((option) => {
                    const voters = relic.votes.filter((vote) => vote.optionId === option.id);
                    const share = total ? voters.length / total : 0;
                    const chosen = option.id === decidedOptionId;

                    return (
                        <li
                            key={option.id}
                            className={`relative overflow-hidden rounded-xl border px-3 py-2.5 ${chosen ? "border-primary bg-primary/8" : ""} ${decidedOptionId && !chosen ? "opacity-55" : ""}`}
                        >
                            <motion.span
                                aria-hidden
                                className="absolute inset-y-0 left-0 bg-primary/12"
                                initial={false}
                                animate={{ width: `${share * 100}%` }}
                                transition={glide}
                            />
                            <div className="relative flex items-center gap-2">
                                {chosen && <SealCheckIcon size={18} weight="fill" className="shrink-0 text-primary" />}
                                <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{option.label}</span>
                                <div className="flex -space-x-1.5">
                                    {voters.slice(0, 4).map((vote) => {
                                        const person = room.members.find((member) => member.id === vote.userId);

                                        return person ? (
                                            <span key={vote.userId} className="rounded-full ring-2 ring-sheet">
                                                <Avatar id={person.id} name={person.username} src={person.avatar} size={18} />
                                            </span>
                                        ) : null;
                                    })}
                                </div>
                                <span className="w-5 text-right text-sm tabular-nums">
                                    <NumberTicker value={voters.length} className="text-foreground" />
                                </span>
                            </div>
                            {open && (
                                <div className="relative mt-2 flex gap-1.5">
                                    <Button
                                        size="xs"
                                        variant={mine === option.id ? "default" : "outline"}
                                        aria-pressed={mine === option.id}
                                        onClick={() =>
                                            act(
                                                relicApi.vote(relic.roomId, relic.id, mine === option.id ? null : option.id),
                                                "Your vote was not counted",
                                            )
                                        }
                                    >
                                        {mine === option.id ? "Your vote" : "Vote"}
                                    </Button>
                                    <Button size="xs" variant="ghost" onClick={() => setConfirming(option.id)}>
                                        <CheckIcon />
                                        Confirm this
                                    </Button>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>

            {decidedOptionId && (
                <p className="mt-2.5 text-xs text-muted-foreground">
                    Confirmed by {decidedById === currentUserId ? "you" : (confirmer?.username ?? "a former member")}
                    {relic.completedAt && ` · ${formatListTime(relic.completedAt)}`}
                </p>
            )}

            {confirming && (
                <ConfirmDialog
                    title="Confirm this decision?"
                    description={`“${options.find((option) => option.id === confirming)?.label}” becomes the outcome, and voting closes. Everyone in the chat will see who confirmed it.`}
                    confirmLabel="Confirm"
                    onConfirm={() => {
                        act(relicApi.decide(relic.roomId, relic.id, confirming), "The decision could not be confirmed");
                        setConfirming(null);
                    }}
                    onClose={() => setConfirming(null)}
                />
            )}
        </section>
    );
}

function Plan({ room, relic }: { room: Conversation; relic: Relic }) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const { tasks = [], participantIds = [], date, place } = relic.metadata;
    const [task, setTask] = useState("");
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState({ date: date ?? "", place: place ?? "" });
    const done = tasks.filter((entry) => entry.doneById).length;
    const joined = !!currentUserId && participantIds.includes(currentUserId);
    const open = relic.status === "ACTIVE";
    const people = participantIds
        .map((id) => room.members.find((member) => member.id === id))
        .filter((member) => !!member);

    async function addTask(event: React.FormEvent) {
        event.preventDefault();

        if (await act(relicApi.addTask(relic.roomId, relic.id, task.trim()), "The task could not be added")) {
            setTask("");
        }
    }

    async function saveDetails(event: React.FormEvent) {
        event.preventDefault();

        if (
            await act(
                relicApi.update(relic.roomId, relic.id, { date: draft.date || null, place: draft.place.trim() || null }),
                "The details could not be saved",
            )
        ) {
            setEditing(false);
        }
    }

    return (
        <section className="mt-4 space-y-4">
            {editing ? (
                <form onSubmit={saveDetails} className="grid grid-cols-2 gap-2">
                    <Input type="date" aria-label="Date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} />
                    <Input aria-label="Place" placeholder="Where" maxLength={120} value={draft.place} onChange={(event) => setDraft({ ...draft, place: event.target.value })} />
                    <div className="col-span-2 flex justify-end gap-1.5">
                        <Button size="xs" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
                        <Button size="xs" type="submit">Save</Button>
                    </div>
                </form>
            ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="flex items-center gap-1.5">
                        <CalendarBlankIcon size={16} className="text-muted-foreground" />
                        {date
                            ? new Date(`${date}T00:00:00`).toLocaleDateString([], { weekday: "short", day: "numeric", month: "long", year: "numeric" })
                            : "No date yet"}
                    </span>
                    <span className="flex items-center gap-1.5">
                        <MapPinIcon size={16} className="text-muted-foreground" />
                        {place || "No place yet"}
                    </span>
                    {open && (
                        <button onClick={() => setEditing(true)} className="text-xs font-medium text-link hover:underline">
                            Change
                        </button>
                    )}
                </div>
            )}

            <div className="flex items-center gap-4">
                <AnimatedCircularProgressBar
                    value={done}
                    max={Math.max(tasks.length, 1)}
                    gaugePrimaryColor="var(--primary)"
                    gaugeSecondaryColor="color-mix(in oklab, var(--foreground), transparent 88%)"
                    className="size-16 text-sm"
                />
                <div className="min-w-0">
                    <p className="text-sm font-medium">
                        {tasks.length === 0 ? "No tasks yet" : `${done} of ${tasks.length} tasks done`}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex -space-x-1.5">
                            {people.slice(0, 6).map((person) => (
                                <span key={person.id} className="rounded-full ring-2 ring-sheet">
                                    <Avatar id={person.id} name={person.username} src={person.avatar} size={20} />
                                </span>
                            ))}
                        </div>
                        <span className="text-xs text-muted-foreground">{people.length} in</span>
                        {open && (
                            <Button
                                size="xs"
                                variant={joined ? "ghost" : "outline"}
                                onClick={() => act(relicApi.setJoined(relic.roomId, relic.id, !joined), "That did not go through")}
                            >
                                {joined ? "Drop out" : "Count me in"}
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            <ul className="space-y-1">
                <AnimatePresence initial={false}>
                    {tasks.map((entry) => {
                        const finisher = room.members.find((member) => member.id === entry.doneById);

                        return (
                            <motion.li
                                key={entry.id}
                                layout
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={spring}
                            >
                                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted">
                                    <input
                                        type="checkbox"
                                        checked={!!entry.doneById}
                                        disabled={!open}
                                        onChange={(event) =>
                                            act(relicApi.setTaskDone(relic.roomId, relic.id, entry.id, event.target.checked), "The task did not update")
                                        }
                                        className="mt-0.5 size-4 accent-(--primary)"
                                    />
                                    <span className={`min-w-0 flex-1 text-sm ${entry.doneById ? "text-muted-foreground line-through" : ""}`}>
                                        {entry.label}
                                    </span>
                                    {finisher && <span className="text-xs text-muted-foreground">{finisher.username}</span>}
                                </label>
                            </motion.li>
                        );
                    })}
                </AnimatePresence>
            </ul>

            {open && (
                <form onSubmit={addTask} className="flex gap-1.5">
                    <Input value={task} onChange={(event) => setTask(event.target.value)} maxLength={120} placeholder="Add a task" aria-label="New task" />
                    <Button type="submit" size="icon" variant="outline" aria-label="Add task" disabled={!task.trim()}>
                        <PlusIcon />
                    </Button>
                </form>
            )}
        </section>
    );
}

function Items({ room, relic }: { room: Conversation; relic: Relic }) {
    if (relic.items.length === 0) {
        return (
            <p className="mt-5 rounded-xl border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">
                Drag messages here, or use Add to a Relic in a message&apos;s menu.
            </p>
        );
    }

    function open(item: Relic["items"][number]) {
        const { message } = item;

        if (message.driftId) {
            useLivingStore.getState().openPanel(room.id, { view: "drift", driftId: message.driftId });
        } else {
            jumpToMessage(message.id);
        }
    }

    return (
        <section className="mt-5">
            <h4 className="text-sm font-semibold">
                {relic.items.length} {relic.items.length === 1 ? "message" : "messages"}
            </h4>
            <ul className="mt-2 space-y-1.5">
                <AnimatePresence initial={false}>
                    {relic.items.map((item) => (
                        <motion.li
                            key={item.id}
                            layout
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={spring}
                            className="group/item relative"
                        >
                            <button
                                onClick={() => open(item)}
                                className="flex w-full gap-2.5 rounded-xl bg-card/80 p-2.5 text-left ring-1 ring-border/60 transition-colors hover:bg-card"
                            >
                                <Avatar id={item.message.sender.id} name={item.message.sender.username} src={item.message.sender.avatar} size={26} />
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-baseline gap-2 text-xs">
                                        <span className="font-semibold">{item.message.sender.username}</span>
                                        <span className="text-muted-foreground">{formatListTime(item.message.createdAt)}</span>
                                        {item.message.driftId && (
                                            <span className="flex items-center gap-0.5 text-muted-foreground">
                                                <GitBranchIcon size={11} />
                                                Drift
                                            </span>
                                        )}
                                    </span>
                                    {item.message.type === "IMAGE" && item.message.fileUrl && !item.message.isDeleted ? (
                                        <Image
                                            src={item.message.fileUrl}
                                            alt={item.message.fileName || "Photo"}
                                            width={240}
                                            height={160}
                                            unoptimized
                                            className="mt-1 h-auto max-h-36 w-auto max-w-full rounded-lg"
                                        />
                                    ) : (
                                        <span className="mt-0.5 line-clamp-3 block text-sm wrap-anywhere">
                                            {messagePreview(item.message)}
                                        </span>
                                    )}
                                </span>
                            </button>
                            {relic.status !== "ARCHIVED" && (
                                <button
                                    onClick={() => act(relicApi.removeItem(room.id, relic.id, item.message.id), "It could not be taken out")}
                                    aria-label="Take out of this Relic"
                                    title="Take out of this Relic"
                                    className="absolute top-1.5 right-1.5 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity group-hover/item:opacity-100 pointer-coarse:p-2 pointer-coarse:opacity-70 hover:bg-muted hover:text-foreground focus-visible:opacity-100 pointer-coarse:opacity-100"
                                >
                                    <XIcon size={13} />
                                </button>
                            )}
                        </motion.li>
                    ))}
                </AnimatePresence>
            </ul>
        </section>
    );
}

export default function RelicView({ room, relic }: { room: Conversation; relic: Relic }) {
    const [renaming, setRenaming] = useState(false);
    const [title, setTitle] = useState(relic.title);
    const [finishing, setFinishing] = useState(false);
    const drop = useMessageDrop(room.id, relic);
    const kind = RELIC_KINDS[relic.type];

    return (
        <div
            {...drop.handlers}
            className={`relative min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-6 transition-colors ${drop.over ? "bg-primary/6" : ""}`}
        >
            <AnimatePresence>
                {drop.over && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="pointer-events-none absolute inset-2 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary/60 bg-sheet/70 font-serif text-xl italic backdrop-blur-sm"
                    >
                        Drop to keep it in {relic.title}
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="flex items-start gap-3">
                <motion.span layoutId={`relic-glyph-${relic.id}`} transition={glide}>
                    <RelicGlyph type={relic.type} size={48} dim={relic.status === "ARCHIVED"} />
                </motion.span>
                <div className="min-w-0 flex-1">
                    {renaming ? (
                        <form
                            className="flex gap-1"
                            onSubmit={async (event) => {
                                event.preventDefault();

                                if (await act(relicApi.update(room.id, relic.id, { title: title.trim() }), "It could not be renamed")) {
                                    setRenaming(false);
                                }
                            }}
                        >
                            <input
                                value={title}
                                onChange={(event) => setTitle(event.target.value)}
                                onKeyDown={(event) => event.key === "Escape" && setRenaming(false)}
                                maxLength={80}
                                autoFocus
                                aria-label="Relic name"
                                className="min-w-0 flex-1 rounded-md bg-muted px-2 font-serif text-2xl outline-none"
                            />
                            <Button size="icon-sm" type="submit" aria-label="Save name" disabled={!title.trim()}>
                                <CheckIcon />
                            </Button>
                        </form>
                    ) : (
                        <h3 className="font-serif text-[1.65rem] leading-tight wrap-anywhere">
                            {relic.title}
                            {relic.status !== "ARCHIVED" && (
                                <button
                                    onClick={() => setRenaming(true)}
                                    aria-label="Rename"
                                    title="Rename"
                                    className="ml-1.5 inline-flex rounded p-1 align-middle text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                    <PencilSimpleIcon size={14} />
                                </button>
                            )}
                        </h3>
                    )}
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <span>{relic.metadata.fromPlan ? "Memory, once a plan" : kind.name}</span>
                        <span
                            className={`rounded-full px-1.5 py-px font-medium ${relic.status === "ACTIVE" ? "bg-primary/12 text-primary" : relic.status === "COMPLETED" ? "bg-online/15 text-online" : "bg-muted"}`}
                        >
                            {STATUS_LABEL[relic.status]}
                        </span>
                        <span>
                            made by {relic.creator.username}, {formatListTime(relic.createdAt)}
                        </span>
                    </p>
                </div>
            </div>

            {relic.metadata.note && <p className="mt-3 text-sm whitespace-pre-wrap">{relic.metadata.note}</p>}

            {relic.type === "DECISION" && <Decision room={room} relic={relic} />}
            {(relic.type === "PLAN" || relic.metadata.fromPlan) && <Plan room={room} relic={relic} />}

            <Items room={room} relic={relic} />

            <div className="mt-5 flex flex-wrap gap-2">
                {relic.status === "ACTIVE" && relic.type !== "DECISION" && (
                    <Button size="sm" onClick={() => setFinishing(true)}>
                        <CheckCircleIcon />
                        {relic.type === "PLAN" ? "It happened: keep it as a Memory" : "Mark as complete"}
                    </Button>
                )}
                {relic.status !== "ARCHIVED" ? (
                    <Button size="sm" variant="ghost" onClick={() => act(relicApi.update(room.id, relic.id, { status: "ARCHIVED" }), "It could not be archived")}>
                        <ArchiveIcon />
                        Archive
                    </Button>
                ) : (
                    <Button size="sm" variant="outline" onClick={() => act(relicApi.update(room.id, relic.id, { status: "ACTIVE" }), "It could not be brought back")}>
                        <ArrowCounterClockwiseIcon />
                        Bring back
                    </Button>
                )}
            </div>

            {relic.activity.length > 0 && (
                <section className="mt-6">
                    <h4 className="text-sm font-semibold">History</h4>
                    <ol className="mt-2 border-l pl-3">
                        {relic.activity.map((entry) => (
                            <li key={entry.id} className="relative py-1 text-xs text-muted-foreground">
                                <span className="absolute top-2.5 -left-[16.5px] size-1.5 rounded-full bg-border" />
                                <span className="font-medium text-foreground">{entry.actor?.username ?? "Someone"}</span>{" "}
                                {describeActivity(entry.type, entry.data)} · {formatListTime(entry.createdAt)}
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            {finishing && (
                <ConfirmDialog
                    title={relic.type === "PLAN" ? "Keep this plan as a Memory?" : "Mark this Relic as complete?"}
                    description={
                        relic.type === "PLAN"
                            ? "The plan becomes a Memory of what happened. Its tasks and details stay, but can no longer change."
                            : "It stays in the chat, finished. You can bring it back later."
                    }
                    confirmLabel={relic.type === "PLAN" ? "Keep as a Memory" : "Mark as complete"}
                    onConfirm={() => {
                        act(relicApi.complete(room.id, relic.id), "It could not be completed");
                        setFinishing(false);
                    }}
                    onClose={() => setFinishing(false)}
                />
            )}
        </div>
    );
}
