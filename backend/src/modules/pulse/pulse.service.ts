import { redisPublisher as redis } from "@config/redis";
import { broadcastMessage } from "@socket/utils/broadcast";
import { SocketEvent } from "@socket/types/event.types";

//
// A room's Pulse is its atmosphere, worked out from what happens in it
// (messages, reactions, Drifts, Relics) and from signals members choose to
// share. Nothing here is stored for long: activity lives for half an hour,
// a signal for three. Clients draw the animation; the server only sends
// the state it comes from.
//

export const SIGNALS = ["PRESENT", "ENERGIZED", "QUIET"] as const;
export type Signal = (typeof SIGNALS)[number];

export type ActivityKind = "message" | "reaction" | "drift" | "return" | "relic" | "celebration";

export type Mood = "quiet" | "focused" | "active" | "collaborative" | "celebratory";

const SIGNAL_TTL_MS = 3 * 60 * 60 * 1000;
const ACTIVITY_KEEP_MS = 30 * 60 * 1000;
// Mood is judged on the last ten minutes
const WINDOW_MS = 10 * 60 * 1000;

const signalsKey = (roomId: string) => `pulse:signals:${roomId}`;
const activityKey = (roomId: string) => `pulse:activity:${roomId}`;
const moodKey = (roomId: string) => `pulse:mood:${roomId}`;

export interface RoomSignal {
    userId: string;
    signal: Signal;
    expiresAt: number;
}

export interface PulseState {
    roomId: string;
    mood: Mood;
    // 0 (still) to 1 (very busy)
    energy: number;
    signals: RoomSignal[];
}

async function readSignals(roomId: string): Promise<RoomSignal[]> {
    const raw = await redis.hGetAll(signalsKey(roomId));
    const now = Date.now();
    const signals: RoomSignal[] = [];
    const expired: string[] = [];

    for (const [userId, value] of Object.entries(raw)) {
        const { signal, expiresAt } = JSON.parse(value) as Omit<RoomSignal, "userId">;

        if (expiresAt > now) {
            signals.push({ userId, signal, expiresAt });
        } else {
            expired.push(userId);
        }
    }

    if (expired.length > 0) {
        await redis.hDel(signalsKey(roomId), expired);
    }

    return signals;
}

export function judgeMood(
    events: { kind: ActivityKind; actorId: string }[],
    signals: RoomSignal[],
): { mood: Mood; energy: number } {
    const count = (kind: ActivityKind) => events.filter((event) => event.kind === kind).length;
    const actors = new Set(events.map((event) => event.actorId).filter(Boolean)).size;
    const signalCount = (signal: Signal) => signals.filter((entry) => entry.signal === signal).length;

    const energized = signalCount("ENERGIZED");
    const quiet = signalCount("QUIET");
    const energy = Math.min(1, (events.length + energized * 2) / 24);

    let mood: Mood = "quiet";

    if (count("celebration") > 0 || count("reaction") >= 6) {
        mood = "celebratory";
    } else if (actors >= 3 || count("drift") + count("return") > 0) {
        mood = "collaborative";
    } else if (events.length >= 5 || (energized > 0 && energized >= quiet)) {
        mood = "active";
    } else if (events.length > 0 || quiet > 0) {
        mood = "focused";
    }

    return { mood, energy: Math.round(energy * 100) / 100 };
}

export async function getPulseService(roomId: string): Promise<PulseState> {
    const now = Date.now();

    await redis.zRemRangeByScore(activityKey(roomId), 0, now - ACTIVITY_KEEP_MS);

    const [members, signals] = await Promise.all([
        redis.zRangeByScore(activityKey(roomId), now - WINDOW_MS, now),
        readSignals(roomId),
    ]);

    const events = members.map((member) => {
        const [, kind, actorId] = member.split("|");

        return { kind: kind as ActivityKind, actorId };
    });

    return { roomId, signals, ...judgeMood(events, signals) };
}

//
// Tell the room when its mood changes (not on every message)
//
async function announceIfChanged(roomId: string) {
    const pulse = await getPulseService(roomId);
    const summary = `${pulse.mood}:${Math.round(pulse.energy * 4)}`;
    const previous = await redis.set(moodKey(roomId), summary, { GET: true, PX: ACTIVITY_KEEP_MS });

    if (previous !== summary) {
        await broadcastMessage(roomId, SocketEvent.ROOM_PULSE_UPDATED, {
            roomId,
            mood: pulse.mood,
            energy: pulse.energy,
        });
    }
}

//
// Never lets a Redis hiccup get in the way of the action that caused it
//
export async function recordPulseActivity(roomId: string, kind: ActivityKind, actorId = "") {
    try {
        const now = Date.now();

        await redis.zAdd(activityKey(roomId), {
            score: now,
            value: `${now}-${Math.random().toString(36).slice(2, 8)}|${kind}|${actorId}`,
        });
        await redis.pExpire(activityKey(roomId), ACTIVITY_KEEP_MS);
        await announceIfChanged(roomId);
    } catch (error) {
        console.error("Pulse activity was not recorded:", error);
    }
}

export async function setSignalService(roomId: string, userId: string, signal: Signal | null) {
    let expiresAt: number | null = null;

    if (signal) {
        expiresAt = Date.now() + SIGNAL_TTL_MS;

        await redis.hSet(signalsKey(roomId), userId, JSON.stringify({ signal, expiresAt }));
        await redis.pExpire(signalsKey(roomId), SIGNAL_TTL_MS);
    } else {
        await redis.hDel(signalsKey(roomId), userId);
    }

    await broadcastMessage(roomId, SocketEvent.ROOM_SIGNAL_UPDATED, {
        roomId,
        userId,
        signal,
        expiresAt,
    });

    await announceIfChanged(roomId);
}
