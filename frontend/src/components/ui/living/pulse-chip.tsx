"use client";

import type { ComponentType } from "react";
import { motion } from "motion/react";
import { IconProps, LightningIcon, MoonStarsIcon, ProhibitIcon, SparkleIcon } from "@phosphor-icons/react";
import { sendSocketEvent } from "@/lib/socket/socketClient";
import { setPulseEnabled, usePulseEnabled } from "@/lib/living/pulse-pref";
import { useAuthStore } from "@/store/auth.store";
import { useLivingStore } from "@/store/living.store";
import { Conversation } from "@/types/conversation";
import { Mood, Signal } from "@/types/living";
import { SocketEvent } from "@/types/socket";
import Avatar from "../avatar";
import {
    Menu,
    MenuCheckboxItem,
    MenuGroup,
    MenuGroupLabel,
    MenuPopup,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuTrigger,
} from "../menu";

export const SIGNALS: { id: Signal; Icon: ComponentType<IconProps>; tint: string; name: string; hint: string }[] = [
    { id: "PRESENT", Icon: SparkleIcon, tint: "text-primary", name: "Present", hint: "I'm here" },
    { id: "ENERGIZED", Icon: LightningIcon, tint: "text-amber-500", name: "Energized", hint: "Let's go" },
    { id: "QUIET", Icon: MoonStarsIcon, tint: "text-sky-400", name: "Quiet", hint: "Just observing" },
];

// Icon, name and hint each keep their own column, so every row lines up
const signalRow = "grid w-full grid-cols-[1rem_auto_1fr] items-center gap-2.5";

const MOODS: Record<Mood, { name: string; about: string; beat: number }> = {
    quiet: { name: "Quiet", about: "Not much is happening right now.", beat: 3.2 },
    focused: { name: "Focused", about: "A few people, a steady conversation.", beat: 2.4 },
    active: { name: "Active", about: "Messages are coming in quickly.", beat: 1.4 },
    collaborative: { name: "Collaborative", about: "Several people are building on each other.", beat: 1.2 },
    celebratory: { name: "Celebratory", about: "Something was decided or finished.", beat: 0.9 },
};

//
// The room's mood in the header. Opens to share a signal of your own.
//
export default function PulseChip({ room }: { room: Conversation }) {
    const currentUserId = useAuthStore((state) => state.user?.id);
    const pulse = useLivingStore((state) => state.pulse[room.id]);
    const enabled = usePulseEnabled();
    const mood = MOODS[pulse?.mood ?? "quiet"];
    const signals = pulse?.signals ?? [];
    const mine = signals.find((entry) => entry.userId === currentUserId)?.signal ?? "";
    const mineSignal = SIGNALS.find((entry) => entry.id === mine);

    function share(signal: string) {
        sendSocketEvent({
            event: SocketEvent.SET_SIGNAL,
            data: { roomId: room.id, signal: signal || null },
        });
    }

    return (
        <Menu>
            <MenuTrigger
                aria-label={`Room pulse: ${mood.name}`}
                title="Room pulse"
                className="relative flex min-h-6 items-center gap-1.5 rounded-full border bg-card/60 px-2.5 py-1 text-xs pointer-coarse:after:absolute pointer-coarse:after:-inset-x-0.5 pointer-coarse:after:-inset-y-2.5 font-medium transition-colors hover:bg-muted"
            >
                <span className="relative flex size-2.5 items-center justify-center">
                    <motion.span
                        className="absolute size-full rounded-full bg-primary"
                        animate={{ scale: [1, 2.2], opacity: [0.55, 0] }}
                        transition={{ duration: mood.beat, repeat: Infinity, ease: "easeOut" }}
                    />
                    <span className="size-2 rounded-full bg-primary" />
                </span>
                <span className="hidden @xl:inline">{mood.name}</span>
                {mineSignal && <mineSignal.Icon aria-hidden weight="fill" className={`size-3.5 ${mineSignal.tint}`} />}
            </MenuTrigger>
            <MenuPopup align="end" className="w-64">
                <div className="px-2 pt-1.5 pb-2">
                    <p className="font-serif text-xl">{mood.name}</p>
                    <p className="text-xs text-muted-foreground">{mood.about}</p>
                </div>
                <MenuSeparator />
                <MenuGroup>
                    <MenuGroupLabel>Your signal here</MenuGroupLabel>
                    <MenuRadioGroup value={mine} onValueChange={(value) => share(String(value))}>
                        {SIGNALS.map((signal) => (
                            <MenuRadioItem key={signal.id} value={signal.id} closeOnClick>
                                <span className={signalRow}>
                                    <signal.Icon aria-hidden weight="fill" className={`size-4 ${signal.tint}`} />
                                    <span>{signal.name}</span>
                                    <span className="justify-self-end text-xs text-muted-foreground">{signal.hint}</span>
                                </span>
                            </MenuRadioItem>
                        ))}
                        <MenuRadioItem value="" closeOnClick>
                            <span className={signalRow}>
                                <ProhibitIcon aria-hidden className="size-4 text-muted-foreground" />
                                <span>No signal</span>
                            </span>
                        </MenuRadioItem>
                    </MenuRadioGroup>
                </MenuGroup>
                {signals.length > 0 && (
                    <>
                        <MenuSeparator />
                        <div className="space-y-1 px-2 py-1.5">
                            {signals.map((entry) => {
                                const person = room.members.find((member) => member.id === entry.userId);
                                const signal = SIGNALS.find((item) => item.id === entry.signal)!;

                                return person ? (
                                    <div key={entry.userId} className="flex items-center gap-2 text-xs">
                                        <Avatar id={person.id} name={person.username} src={person.avatar} size={18} />
                                        <span className="min-w-0 flex-1 truncate">
                                            {person.id === currentUserId ? "You" : person.username}
                                        </span>
                                        <span className="flex items-center gap-1 text-muted-foreground">
                                            <signal.Icon aria-hidden weight="fill" className={`size-3.5 ${signal.tint}`} />
                                            {signal.name}
                                        </span>
                                    </div>
                                ) : null;
                            })}
                        </div>
                    </>
                )}
                <MenuSeparator />
                <MenuCheckboxItem checked={enabled} onCheckedChange={(checked) => setPulseEnabled(!!checked)}>
                    Show the pulse behind messages
                </MenuCheckboxItem>
                <p className="px-2 pb-1.5 text-[11px] text-muted-foreground">
                    Signals last three hours. The pulse comes from what happens in the room, never
                    from watching anyone.
                </p>
            </MenuPopup>
        </Menu>
    );
}
