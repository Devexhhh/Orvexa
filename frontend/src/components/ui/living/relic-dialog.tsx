"use client";

import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { apiErrorMessage } from "@/lib/api/client";
import { glide } from "@/lib/motion";
import { createRelic, NewRelic } from "@/services/living.service";
import { useLivingStore } from "@/store/living.store";
import { RelicType } from "@/types/living";
import { Button } from "../button";
import { Input } from "../input";
import Modal from "../modals/modal";
import { RELIC_KINDS, RELIC_ORDER, RelicGlyph } from "./relic-kinds";

//
// A growing list of short text fields (decision options, plan tasks)
//
function ListField({
    label,
    items,
    onChange,
    placeholder,
    min = 0,
}: {
    label: string;
    items: string[];
    onChange: (items: string[]) => void;
    placeholder: (index: number) => string;
    min?: number;
}) {
    return (
        <fieldset className="mt-4">
            <legend className="text-sm font-medium">{label}</legend>
            <div className="mt-1.5 space-y-1.5">
                {items.map((item, index) => (
                    <div key={index} className="flex gap-1.5">
                        <Input
                            value={item}
                            onChange={(event) =>
                                onChange(items.map((entry, at) => (at === index ? event.target.value : entry)))
                            }
                            maxLength={120}
                            placeholder={placeholder(index)}
                            aria-label={`${label} ${index + 1}`}
                        />
                        {items.length > min && (
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Remove"
                                onClick={() => onChange(items.filter((_, at) => at !== index))}
                            >
                                <XIcon />
                            </Button>
                        )}
                    </div>
                ))}
            </div>
            {items.length < 8 && (
                <Button variant="ghost" size="sm" className="mt-1" onClick={() => onChange([...items, ""])}>
                    <PlusIcon />
                    Add another
                </Button>
            )}
        </fieldset>
    );
}

export default function RelicDialog({ roomId, messageIds }: { roomId: string; messageIds: string[] }) {
    const [type, setType] = useState<RelicType>(messageIds.length === 1 ? "QUOTE" : "MEMORY");
    const [title, setTitle] = useState("");
    const [note, setNote] = useState("");
    const [question, setQuestion] = useState("");
    const [options, setOptions] = useState(["", ""]);
    const [date, setDate] = useState("");
    const [place, setPlace] = useState("");
    const [tasks, setTasks] = useState([""]);
    const [saving, setSaving] = useState(false);
    const close = () => useLivingStore.getState().startRelic(null);

    const filled = (list: string[]) => list.map((entry) => entry.trim()).filter(Boolean);
    const ready = !!title.trim() && (type !== "DECISION" || filled(options).length >= 2);

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setSaving(true);

        const relic: NewRelic = { type, title: title.trim(), messageIds, note: note.trim() || undefined };

        if (type === "DECISION") {
            relic.question = question.trim() || undefined;
            relic.options = filled(options);
        }

        if (type === "PLAN") {
            relic.date = date || undefined;
            relic.place = place.trim() || undefined;
            relic.tasks = filled(tasks);
        }

        try {
            const created = await createRelic(roomId, relic);
            const living = useLivingStore.getState();

            living.upsertRelic(created);
            living.openPanel(roomId, { view: "relic", relicId: created.id });
            close();
        } catch (error) {
            toast.error(apiErrorMessage(error, "The Relic could not be made"));
            setSaving(false);
        }
    }

    return (
        <Modal title="Make a Relic" onClose={close}>
            <form onSubmit={handleSubmit}>
                <p className="text-sm text-muted-foreground">
                    {messageIds.length > 0
                        ? `It will hold the ${messageIds.length === 1 ? "message you chose" : `${messageIds.length} messages you chose`}. You can add more later by dragging messages onto it.`
                        : "Relics stay in this chat. Add messages to it later by dragging them onto it."}
                </p>

                <div role="radiogroup" aria-label="Kind of Relic" className="mt-4 grid grid-cols-3 gap-1.5">
                    {RELIC_ORDER.map((kind) => (
                        <button
                            key={kind}
                            type="button"
                            role="radio"
                            aria-checked={type === kind}
                            onClick={() => setType(kind)}
                            className="relative flex flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-medium transition-colors hover:bg-muted"
                        >
                            {type === kind && (
                                <motion.span
                                    layoutId="relic-kind"
                                    transition={glide}
                                    className="absolute inset-0 rounded-xl bg-muted ring-1 ring-primary/50"
                                />
                            )}
                            <span className="relative">
                                <RelicGlyph type={kind} size={30} dim={type !== kind} />
                            </span>
                            <span className="relative">{RELIC_KINDS[kind].name}</span>
                        </button>
                    ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{RELIC_KINDS[type].hint}</p>

                <label className="mt-4 block text-sm font-medium" htmlFor="relic-title">
                    Name
                </label>
                <Input
                    id="relic-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={80}
                    placeholder={type === "PLAN" ? "The Manali trip, January 2027" : "Give it a name"}
                    autoFocus
                    className="mt-1.5 font-serif text-lg"
                />

                {type === "DECISION" && (
                    <>
                        <label className="mt-4 block text-sm font-medium" htmlFor="relic-question">
                            Question
                        </label>
                        <Input
                            id="relic-question"
                            value={question}
                            onChange={(event) => setQuestion(event.target.value)}
                            maxLength={200}
                            placeholder="What are we deciding?"
                            className="mt-1.5"
                        />
                        <ListField
                            label="Options"
                            items={options}
                            onChange={setOptions}
                            min={2}
                            placeholder={(index) => `Option ${index + 1}`}
                        />
                    </>
                )}

                {type === "PLAN" && (
                    <>
                        <div className="mt-4 grid grid-cols-2 gap-2">
                            <label className="text-sm font-medium">
                                Date
                                <Input
                                    type="date"
                                    value={date}
                                    onChange={(event) => setDate(event.target.value)}
                                    className="mt-1.5"
                                />
                            </label>
                            <label className="text-sm font-medium">
                                Place
                                <Input
                                    value={place}
                                    onChange={(event) => setPlace(event.target.value)}
                                    maxLength={120}
                                    placeholder="Where"
                                    className="mt-1.5"
                                />
                            </label>
                        </div>
                        <ListField
                            label="Tasks"
                            items={tasks}
                            onChange={setTasks}
                            placeholder={(index) => (index === 0 ? "Book the tickets" : "Another task")}
                        />
                    </>
                )}

                {type !== "DECISION" && type !== "PLAN" && (
                    <>
                        <label className="mt-4 block text-sm font-medium" htmlFor="relic-note">
                            Note <span className="font-normal text-muted-foreground">(optional)</span>
                        </label>
                        <textarea
                            id="relic-note"
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            maxLength={500}
                            rows={2}
                            className="mt-1.5 w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                    </>
                )}

                <div className="mt-5 flex justify-end gap-2">
                    <Button variant="ghost" onClick={close}>
                        Cancel
                    </Button>
                    <Button type="submit" loading={saving} disabled={!ready}>
                        Make the Relic
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
