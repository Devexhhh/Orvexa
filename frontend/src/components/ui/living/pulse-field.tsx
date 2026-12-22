"use client";

import { useEffect, useRef } from "react";
import { pulseBus } from "@/lib/living/pulse-bus";
import { useLivingStore } from "@/store/living.store";
import { usePresenceStore } from "@/store/presence.store";
import { Conversation } from "@/types/conversation";
import { Mood, Signal } from "@/types/living";

//
// How lively each mood is: speed of drift, brightness of the lights
//
const MOOD_TEMPO: Record<Mood, { speed: number; glow: number }> = {
    quiet: { speed: 0.35, glow: 0.45 },
    focused: { speed: 0.55, glow: 0.6 },
    active: { speed: 1, glow: 0.85 },
    collaborative: { speed: 0.95, glow: 1 },
    celebratory: { speed: 1.25, glow: 1.1 },
};

const SIGNAL_LOOK: Record<Signal, { size: number; bright: number; speed: number }> = {
    PRESENT: { size: 1, bright: 1, speed: 1 },
    ENERGIZED: { size: 1.25, bright: 1.35, speed: 1.8 },
    QUIET: { size: 0.75, bright: 0.55, speed: 0.5 },
};

// A stable number in [0, 1) from an id
function hash(id: string, salt = 0) {
    let value = 2166136261 ^ salt;

    for (const char of id) {
        value = Math.imul(value ^ char.charCodeAt(0), 16777619) >>> 0;
    }

    return value / 4294967296;
}

interface Ripple {
    x: number;
    y: number;
    born: number;
    kind: "message" | "reaction" | "drift" | "landmark" | "signal";
}

function readColors() {
    const style = getComputedStyle(document.documentElement);
    const get = (name: string) => style.getPropertyValue(name).trim() || "#a4161a";

    return {
        primary: get("--primary"),
        people: [0, 1, 2, 3].map((index) => get(`--person-${index}`)),
        dark: document.documentElement.classList.contains("dark"),
    };
}

//
// A room's Pulse: one light per member who is here, ripples when something
// happens, landmarks for its Relics. Built only from room events and
// signals people chose to share. Everything is drawn here, on this device.
//
export default function PulseField({ room }: { room: Conversation }) {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // Read inside the animation loop without re-rendering
    const stateRef = useRef({
        room,
        online: [] as string[],
        signals: [] as { userId: string; signal: Signal }[],
        relics: [] as { id: string; done: boolean }[],
        mood: "quiet" as Mood,
        ripples: [] as Ripple[],
    });

    useEffect(() => {
        stateRef.current.room = room;

        const sync = () => {
            const living = useLivingStore.getState();
            const pulse = living.pulse[room.id];
            const presence = usePresenceStore.getState();

            stateRef.current.online = room.members
                .map((member) => member.id)
                .filter((id) => presence.onlineUsers.includes(id));
            stateRef.current.signals = pulse?.signals ?? [];
            stateRef.current.mood = pulse?.mood ?? "quiet";
            stateRef.current.relics = (living.relics[room.id] ?? [])
                .filter((relic) => relic.status !== "ARCHIVED")
                .map((relic) => ({ id: relic.id, done: relic.status === "COMPLETED" }));
        };

        sync();

        const offLiving = useLivingStore.subscribe(sync);
        const offPresence = usePresenceStore.subscribe(sync);

        return () => {
            offLiving();
            offPresence();
        };
    }, [room]);

    useEffect(() => {
        const canvas = canvasRef.current!;
        const context = canvas.getContext("2d")!;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let colors = readColors();
        let frame = 0;
        let width = 0;
        let height = 0;
        let energy = 0.3;
        let drawnAt = 0;

        // Phones and tablets draw half as often, which saves battery
        const frameGap = window.matchMedia("(pointer: coarse)").matches ? 30 : 0;

        const themeWatcher = new MutationObserver(() => (colors = readColors()));

        themeWatcher.observe(document.documentElement, { attributeFilter: ["class", "data-accent"] });

        const resize = () => {
            const ratio = Math.min(window.devicePixelRatio || 1, 2);

            width = canvas.clientWidth;
            height = canvas.clientHeight;
            canvas.width = width * ratio;
            canvas.height = height * ratio;
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
        };

        const observer = new ResizeObserver(resize);

        observer.observe(canvas);
        resize();

        // Where a member's light is at time t (seconds)
        const lightAt = (userId: string, t: number, speed: number) => {
            const a = hash(userId, 1);
            const b = hash(userId, 2);
            const phase = hash(userId, 3) * Math.PI * 2;

            return {
                x: width * (0.12 + 0.76 * a) + Math.sin(t * 0.21 * speed + phase) * width * 0.06,
                y: height * (0.14 + 0.5 * b) + Math.cos(t * 0.17 * speed + phase * 1.3) * height * 0.05,
            };
        };

        const glow = (x: number, y: number, radius: number, color: string, alpha: number) => {
            const gradient = context.createRadialGradient(x, y, 0, x, y, radius);

            gradient.addColorStop(0, color);
            gradient.addColorStop(1, "transparent");
            context.globalAlpha = Math.max(0, Math.min(1, alpha));
            context.fillStyle = gradient;
            context.beginPath();
            context.arc(x, y, radius, 0, Math.PI * 2);
            context.fill();
        };

        const offBus = pulseBus.subscribe((roomId, kind, userId) => {
            if (roomId !== stateRef.current.room.id) {
                return;
            }

            const t = performance.now() / 1000;
            const origin = userId
                ? lightAt(userId, t, MOOD_TEMPO[stateRef.current.mood].speed)
                : { x: width / 2, y: height * 0.4 };

            stateRef.current.ripples.push({ ...origin, born: performance.now(), kind });
            energy = Math.min(1, energy + (kind === "message" ? 0.08 : 0.15));
        });

        const draw = (now: number) => {
            if (!reduced && now - drawnAt < frameGap) {
                frame = requestAnimationFrame(draw);
                return;
            }

            const elapsed = Math.min((now - drawnAt) / 16.7, 4);

            drawnAt = now;

            const state = stateRef.current;
            const tempo = MOOD_TEMPO[state.mood];
            const t = now / 1000;
            const blend = colors.dark ? "lighter" : "multiply";

            // Activity rises with events and settles on its own
            energy += ((state.mood === "quiet" ? 0.15 : 0.45) - energy) * 0.004 * elapsed;

            context.clearRect(0, 0, width, height);
            context.globalCompositeOperation = blend;

            //
            // The room's ambient breath, centred a little high
            //
            const breath = 0.5 + 0.5 * Math.sin(t * 0.6 * tempo.speed);

            glow(width * 0.5, height * 0.35, Math.max(width, height) * (0.45 + 0.05 * breath), colors.primary, (colors.dark ? 0.1 : 0.06) * tempo.glow * (0.6 + energy));

            //
            // Landmarks: the room's Relics, resting along the lower band
            //
            for (const relic of state.relics) {
                const x = width * (0.08 + 0.84 * hash(relic.id, 5));
                const y = height * (0.62 + 0.12 * hash(relic.id, 6));
                const size = relic.done ? 7 : 5;

                glow(x, y, 34, colors.primary, (colors.dark ? 0.22 : 0.14) * tempo.glow);
                context.globalAlpha = colors.dark ? 0.55 : 0.35;
                context.fillStyle = colors.primary;
                context.beginPath();
                context.moveTo(x, y - size);
                context.lineTo(x + size * 0.75, y);
                context.lineTo(x, y + size);
                context.lineTo(x - size * 0.75, y);
                context.closePath();
                context.fill();
            }

            //
            // One light per member who is here, shaped by their signal
            //
            for (const userId of state.online) {
                const signal = state.signals.find((entry) => entry.userId === userId)?.signal;
                const look = signal ? SIGNAL_LOOK[signal] : { size: 0.85, bright: 0.8, speed: 1 };
                const { x, y } = lightAt(userId, t, tempo.speed * look.speed);
                const color = colors.people[Math.floor(hash(userId) * 4) % 4];
                const flicker = 0.85 + 0.15 * Math.sin(t * 2 * look.speed + hash(userId, 4) * 10);

                glow(x, y, 70 * look.size, color, (colors.dark ? 0.28 : 0.2) * look.bright * tempo.glow * flicker);
                glow(x, y, 9 * look.size, color, (colors.dark ? 0.7 : 0.45) * look.bright);
            }

            //
            // Ripples from things that just happened
            //
            state.ripples = state.ripples.filter((ripple) => now - ripple.born < 2600);

            for (const ripple of state.ripples) {
                const age = (now - ripple.born) / 2600;
                const ease = 1 - Math.pow(1 - age, 3);

                context.globalAlpha = (1 - age) * (colors.dark ? 0.5 : 0.35);
                context.strokeStyle = colors.primary;
                context.lineWidth = ripple.kind === "landmark" ? 2 : 1.2;

                if (ripple.kind === "drift") {
                    // A branch splitting off
                    context.beginPath();
                    context.moveTo(ripple.x, ripple.y);
                    context.quadraticCurveTo(ripple.x, ripple.y + 60 * ease, ripple.x + 140 * ease, ripple.y + 70 * ease);
                    context.moveTo(ripple.x, ripple.y);
                    context.quadraticCurveTo(ripple.x, ripple.y + 60 * ease, ripple.x - 140 * ease, ripple.y + 70 * ease);
                    context.stroke();
                } else {
                    const reach = ripple.kind === "reaction" ? 40 : ripple.kind === "landmark" ? 160 : 110;

                    context.beginPath();
                    context.arc(ripple.x, ripple.y, 6 + reach * ease, 0, Math.PI * 2);
                    context.stroke();
                }
            }

            context.globalAlpha = 1;
            context.globalCompositeOperation = "source-over";

            if (!reduced) {
                frame = requestAnimationFrame(draw);
            }
        };

        frame = requestAnimationFrame(draw);

        // With reduced motion, a still picture that updates now and then
        const still = reduced ? setInterval(() => requestAnimationFrame(draw), 4000) : undefined;

        return () => {
            cancelAnimationFrame(frame);
            clearInterval(still);
            observer.disconnect();
            themeWatcher.disconnect();
            offBus();
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden
            className="pointer-events-none absolute inset-0 size-full mask-[linear-gradient(to_bottom,black_55%,transparent_92%)]"
        />
    );
}
