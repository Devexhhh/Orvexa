"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import toast from "react-hot-toast";
import {
    CaretLeftIcon,
    CaretRightIcon,
    CheckIcon,
    PauseIcon,
    PencilSimpleIcon,
    PlayIcon,
    XIcon,
} from "@phosphor-icons/react";
import { apiErrorMessage } from "@/lib/api/client";
import { jumpToMessage } from "@/lib/living/jump";
import { spring } from "@/lib/motion";
import { useAccent } from "@/lib/theme/accent";
import { getReplay, renameChapter } from "@/services/living.service";
import { useLivingStore } from "@/store/living.store";
import { Chapter, Moment, Replay as ReplayData } from "@/types/living";
import Avatar from "../avatar";
import Loader from "../loader";
import { NumberTicker } from "../number-ticker";
import Silk from "../silk";

// How long each moment stays on screen while playing
const MOMENT_MS = 4200;

const dateFormat = (at: string, withYear = false) =>
    new Date(at).toLocaleDateString([], { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });

function chapterRange(chapter: Chapter) {
    const start = dateFormat(chapter.startsAt);
    const end = dateFormat(chapter.endsAt);

    return start === end ? start : `${start} – ${end}`;
}

function Stat({ value, label }: { value: number; label: string }) {
    return (
        <div>
            <NumberTicker value={value} className="font-serif text-5xl text-[#f5f3f4] sm:text-6xl" />
            <p className="mt-1 text-sm text-[#b1a7a6]">{label}</p>
        </div>
    );
}

function Intro({ data }: { data: ReplayData }) {
    // The last chapter ends today
    const today = data.chapters[data.chapters.length - 1]?.endsAt ?? data.room.createdAt;
    const days = Math.max(1, Math.round((new Date(today).getTime() - new Date(data.room.createdAt).getTime()) / 86_400_000));

    return (
        <motion.div
            key="intro"
            initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -20, filter: "blur(8px)" }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
        >
            <p className="text-sm text-[#b1a7a6]">Since {dateFormat(data.room.createdAt, true)}</p>
            <h2 className="mt-2 font-serif text-5xl leading-[1.05] sm:text-7xl">{data.room.name}</h2>
            <p className="mt-4 text-lg text-[#d3d3d3]">
                {days === 1 ? "One day" : `${days} days`} in {data.chapters.length}{" "}
                {data.chapters.length === 1 ? "chapter" : "chapters"}.
            </p>
            <div className="mt-10 grid grid-cols-2 gap-x-10 gap-y-6 sm:grid-cols-4">
                <Stat value={data.stats.messages} label="messages" />
                <Stat value={data.stats.drifts} label={data.stats.drifts === 1 ? "Drift" : "Drifts"} />
                <Stat value={data.stats.relics} label={data.stats.relics === 1 ? "Relic" : "Relics"} />
                <Stat value={data.stats.members} label={data.stats.members === 1 ? "member" : "members"} />
            </div>
        </motion.div>
    );
}

function MomentCard({
    moment,
    chapter,
    onOpen,
}: {
    moment: Moment;
    chapter: Chapter;
    onOpen?: () => void;
}) {
    return (
        <motion.div
            key={moment.id}
            initial={{ opacity: 0, y: 24, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -16, filter: "blur(8px)" }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
        >
            <p className="text-sm text-[#b1a7a6]">
                Chapter {chapter.number} · {new Date(moment.at).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h3 className="mt-3 font-serif text-4xl leading-[1.08] text-balance sm:text-6xl">{moment.title}</h3>
            {moment.detail && (
                <p className="mt-4 max-w-xl text-lg text-pretty text-[#d3d3d3]">
                    {moment.type === "FIRST_MESSAGE" ? `“${moment.detail}”` : moment.detail}
                </p>
            )}
            <div className="mt-6 flex items-center gap-3">
                {moment.actor && (
                    <span className="flex items-center gap-2 text-sm text-[#d3d3d3]">
                        <Avatar id={moment.actor.id} name={moment.actor.username} src={moment.actor.avatar} size={26} />
                        {moment.actor.username}
                    </span>
                )}
                {onOpen && (
                    <button
                        onClick={onOpen}
                        className="rounded-full border border-[#f5f3f4]/25 px-3 py-1 text-sm transition-colors hover:bg-[#f5f3f4]/10"
                    >
                        Open it
                    </button>
                )}
            </div>
        </motion.div>
    );
}

function ChapterTitle({
    roomId,
    chapter,
    active,
    onSelect,
    onRenamed,
}: {
    roomId: string;
    chapter: Chapter;
    active: boolean;
    onSelect: () => void;
    onRenamed: (title: string) => void;
}) {
    const [editing, setEditing] = useState(false);
    const [title, setTitle] = useState(chapter.title);

    async function save(event: React.FormEvent) {
        event.preventDefault();

        try {
            await renameChapter(roomId, chapter.key, title.trim());
            onRenamed(title.trim() || chapter.autoTitle);
            setEditing(false);
        } catch (error) {
            toast.error(apiErrorMessage(error, "The chapter could not be renamed"));
        }
    }

    return (
        <li className="group/chapter relative">
            {active && (
                <motion.span layoutId="replay-chapter" transition={spring} className="absolute inset-y-1 -left-3 w-0.5 rounded-full bg-[#f5f3f4]" />
            )}
            {editing ? (
                <form onSubmit={save} className="flex gap-1 py-1">
                    <input
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        onKeyDown={(event) => {
                            event.stopPropagation();

                            if (event.key === "Escape") {
                                setEditing(false);
                            }
                        }}
                        maxLength={60}
                        autoFocus
                        placeholder={chapter.autoTitle}
                        aria-label="Chapter title"
                        className="min-w-0 flex-1 rounded bg-[#f5f3f4]/10 px-2 font-serif text-lg italic outline-none"
                    />
                    <button type="submit" aria-label="Save" className="rounded p-1 hover:bg-[#f5f3f4]/10">
                        <CheckIcon size={16} />
                    </button>
                </form>
            ) : (
                <div className="flex items-start gap-1">
                    <button onClick={onSelect} className={`flex-1 py-1.5 text-left transition-opacity ${active ? "" : "opacity-55 hover:opacity-90"}`}>
                        <span className="block text-xs text-[#b1a7a6] tabular-nums">
                            {String(chapter.number).padStart(2, "0")} · {chapterRange(chapter)}
                        </span>
                        <span className="block font-serif text-xl leading-tight italic">{chapter.title}</span>
                    </button>
                    <button
                        onClick={() => setEditing(true)}
                        aria-label={`Rename chapter ${chapter.number}`}
                        title="Rename"
                        className="mt-5 rounded p-1 opacity-0 transition-opacity group-hover/chapter:opacity-70 hover:bg-[#f5f3f4]/10 focus-visible:opacity-100 pointer-coarse:opacity-60"
                    >
                        <PencilSimpleIcon size={14} />
                    </button>
                </div>
            )}
        </li>
    );
}

//
// A room's history, played back chapter by chapter
//
export default function Replay({ roomId }: { roomId: string }) {
    const accent = useAccent();
    const [data, setData] = useState<ReplayData | null>(null);
    // -1 is the opening card with the room's numbers
    const [index, setIndex] = useState(-1);
    const [playing, setPlaying] = useState(true);
    const close = useCallback(() => useLivingStore.getState().openReplay(null), []);

    useEffect(() => {
        getReplay(roomId)
            .then(setData)
            .catch((error) => {
                toast.error(apiErrorMessage(error, "This room's replay could not be loaded"));
                close();
            });
    }, [roomId, close]);

    const moments = useMemo(
        () => data?.chapters.flatMap((chapter, chapterIndex) => chapter.moments.map((moment) => ({ moment, chapterIndex }))) ?? [],
        [data],
    );

    const step = useCallback(
        (by: number) => setIndex((current) => Math.max(-1, Math.min(moments.length - 1, current + by))),
        [moments.length],
    );

    // Autoplay stops by itself on the last moment
    const atEnd = index >= moments.length - 1;
    const isPlaying = playing && !atEnd;

    useEffect(() => {
        if (!isPlaying || !data) {
            return;
        }

        const timer = setTimeout(() => step(1), index === -1 ? 5200 : MOMENT_MS);

        return () => clearTimeout(timer);
    }, [isPlaying, index, data, step]);

    useEffect(() => {
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                close();
            } else if (event.key === "ArrowRight") {
                setPlaying(false);
                step(1);
            } else if (event.key === "ArrowLeft") {
                setPlaying(false);
                step(-1);
            } else if (event.key === " ") {
                event.preventDefault();
                setPlaying((value) => !value);
            }
        }

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);
    }, [close, step]);

    const current = index >= 0 ? moments[index] : undefined;
    const chapter = current && data ? data.chapters[current.chapterIndex] : undefined;

    function openMoment(moment: Moment) {
        const living = useLivingStore.getState();

        if (moment.type.startsWith("DRIFT_") && moment.entityId) {
            living.openPanel(roomId, { view: "drift", driftId: moment.entityId });
        } else if ((moment.type.startsWith("RELIC_") || moment.type === "DECISION_MADE") && moment.entityId) {
            living.openPanel(roomId, { view: "relic", relicId: moment.entityId });
        } else if (moment.type === "FIRST_MESSAGE" && moment.entityId) {
            setTimeout(() => jumpToMessage(moment.entityId!), 300);
        }

        close();
    }

    const openable = (moment: Moment) => !!moment.entityId && moment.type !== "NOW";

    return (
        <motion.div
            role="dialog"
            aria-modal
            aria-label="Room replay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0b090a] text-[#f5f3f4]"
        >
            <div aria-hidden className="absolute inset-0 opacity-55">
                <Silk color={accent.silk} sheenColor={accent.sheen} speed={1.4} scale={1.3} sheen={0.4} glow={0.15} rotation={0.4} dpr={1} />
            </div>
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_30%_60%,#0b090a_25%,transparent_80%)]" />

            <header className="relative flex items-center gap-3 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-10">
                <span className="font-dots text-lg tracking-wide">Replay</span>
                <span className="truncate text-sm text-[#b1a7a6]">{data?.room.name}</span>
                <span className="flex-1" />
                <button onClick={close} aria-label="Close replay" className="rounded-full p-2 transition-colors hover:bg-[#f5f3f4]/10">
                    <XIcon size={20} />
                </button>
            </header>

            {!data ? (
                <div className="relative flex flex-1 items-center justify-center">
                    <Loader label="Gathering this room's history" />
                </div>
            ) : (
                <>
                    <div className="relative flex min-h-0 flex-1 gap-10 px-5 sm:px-10">
                        <nav aria-label="Chapters" className="hidden w-60 shrink-0 overflow-y-auto py-10 pl-3 lg:block">
                            <ol className="space-y-1">
                                {data.chapters.map((entry, chapterIndex) => (
                                    <ChapterTitle
                                        key={entry.key}
                                        roomId={roomId}
                                        chapter={entry}
                                        active={current?.chapterIndex === chapterIndex}
                                        onSelect={() => {
                                            setPlaying(false);
                                            setIndex(moments.findIndex((item) => item.chapterIndex === chapterIndex));
                                        }}
                                        onRenamed={(title) =>
                                            setData((value) =>
                                                value && {
                                                    ...value,
                                                    chapters: value.chapters.map((item) => (item.key === entry.key ? { ...item, title } : item)),
                                                },
                                            )
                                        }
                                    />
                                ))}
                            </ol>
                        </nav>

                        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto py-4 pb-6 [justify-content:safe_center]">
                            {chapter && (
                                <AnimatePresence mode="wait">
                                    <motion.div
                                        key={chapter.key}
                                        initial={{ opacity: 0, x: -12 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0 }}
                                        transition={spring}
                                        className="mb-8 max-w-xl border-l-2 border-[#f5f3f4]/30 pl-4"
                                    >
                                        <p className="font-serif text-2xl italic">{chapter.title}</p>
                                        <p className="text-sm text-[#b1a7a6]">{chapter.summary}</p>
                                    </motion.div>
                                </AnimatePresence>
                            )}

                            <AnimatePresence mode="wait">
                                {current && chapter ? (
                                    <MomentCard
                                        key={current.moment.id}
                                        moment={current.moment}
                                        chapter={chapter}
                                        onOpen={openable(current.moment) ? () => openMoment(current.moment) : undefined}
                                    />
                                ) : (
                                    <Intro key="intro" data={data} />
                                )}
                            </AnimatePresence>
                        </div>
                    </div>

                    <footer className="relative px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-10">
                        {/* Every moment as a mark on the timeline, chapters separated */}
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => { setPlaying(false); step(-1); }}
                                aria-label="Previous moment"
                                className="rounded-full p-2 transition-colors hover:bg-[#f5f3f4]/10"
                            >
                                <CaretLeftIcon size={18} />
                            </button>
                            <button
                                onClick={() => {
                                    if (atEnd) {
                                        setIndex(-1);
                                        setPlaying(true);
                                    } else {
                                        setPlaying(!isPlaying);
                                    }
                                }}
                                aria-label={isPlaying ? "Pause" : atEnd ? "Play again" : "Play"}
                                className="flex size-11 items-center justify-center rounded-full bg-[#f5f3f4] text-[#0b090a] transition-transform active:scale-95"
                            >
                                {isPlaying ? <PauseIcon size={18} weight="fill" /> : <PlayIcon size={18} weight="fill" />}
                            </button>
                            <button
                                onClick={() => { setPlaying(false); step(1); }}
                                aria-label="Next moment"
                                className="rounded-full p-2 transition-colors hover:bg-[#f5f3f4]/10"
                            >
                                <CaretRightIcon size={18} />
                            </button>

                            <ol className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-3 [scrollbar-width:none]" aria-label="Moments">
                                {moments.map((item, at) => {
                                    const startsChapter = at > 0 && moments[at - 1].chapterIndex !== item.chapterIndex;

                                    return (
                                        <li key={item.moment.id} className={`flex items-center ${startsChapter ? "ml-3" : ""}`}>
                                            <button
                                                onClick={() => { setPlaying(false); setIndex(at); }}
                                                aria-label={item.moment.title}
                                                aria-current={at === index}
                                                title={item.moment.title}
                                                className="group/dot flex h-6 items-center px-0.5"
                                            >
                                                <motion.span
                                                    animate={{
                                                        width: at === index ? 28 : 8,
                                                        opacity: at <= index ? 1 : 0.35,
                                                    }}
                                                    transition={spring}
                                                    className="block h-2 rounded-full bg-[#f5f3f4] group-hover/dot:opacity-100"
                                                />
                                            </button>
                                        </li>
                                    );
                                })}
                            </ol>
                            <span className="shrink-0 text-xs text-[#b1a7a6] tabular-nums">
                                {Math.max(0, index + 1)} / {moments.length}
                            </span>
                        </div>
                    </footer>
                </>
            )}
        </motion.div>
    );
}
