import { create } from "zustand";
import { Drift, Mood, Pulse, Relic, Signal } from "@/types/living";
import { Message } from "@/types/message";

//
// What the side panel next to the chat shows
//
export type LivingPanel =
    | { view: "drifts" }
    | { view: "drift"; driftId: string }
    | { view: "relics" }
    | { view: "relic"; relicId: string };

interface LivingState {
    drifts: Record<string, Drift[]>;
    relics: Record<string, Relic[]>;
    pulse: Record<string, Pulse>;

    // Per room, so switching chats keeps each one's panel
    panel: Record<string, LivingPanel | null>;

    // Dialogs
    driftFrom: Message | null;
    relicFrom: { roomId: string; messageIds: string[] } | null;
    replayRoomId: string | null;

    // A message being dragged towards the Relic shelf
    dragging: Message | null;

    setDrifts: (roomId: string, drifts: Drift[]) => void;
    upsertDrift: (drift: Drift) => void;
    noteDriftMessage: (roomId: string, driftId: string, senderId: string, at: string) => void;
    setRelics: (roomId: string, relics: Relic[]) => void;
    upsertRelic: (relic: Relic) => void;
    setPulse: (pulse: Pulse) => void;
    setMood: (roomId: string, mood: Mood, energy: number) => void;
    setSignal: (roomId: string, userId: string, signal: Signal | null, expiresAt: number | null) => void;

    openPanel: (roomId: string, panel: LivingPanel | null) => void;
    startDrift: (message: Message | null) => void;
    startRelic: (from: { roomId: string; messageIds: string[] } | null) => void;
    openReplay: (roomId: string | null) => void;
    setDragging: (message: Message | null) => void;
    reset: () => void;
}

const initial = {
    drifts: {},
    relics: {},
    pulse: {},
    panel: {},
    driftFrom: null,
    relicFrom: null,
    replayRoomId: null,
    dragging: null,
};

function upsert<T extends { id: string }>(list: T[] | undefined, item: T) {
    const items = list ?? [];

    return items.some((entry) => entry.id === item.id)
        ? items.map((entry) => (entry.id === item.id ? item : entry))
        : [...items, item];
}

export const useLivingStore = create<LivingState>((set) => ({
    ...initial,

    setDrifts: (roomId, drifts) => set((state) => ({ drifts: { ...state.drifts, [roomId]: drifts } })),

    upsertDrift: (drift) =>
        set((state) => ({
            drifts: { ...state.drifts, [drift.roomId]: upsert(state.drifts[drift.roomId], drift) },
        })),

    noteDriftMessage: (roomId, driftId, senderId, at) =>
        set((state) => ({
            drifts: {
                ...state.drifts,
                [roomId]: (state.drifts[roomId] ?? []).map((drift) =>
                    drift.id === driftId
                        ? {
                            ...drift,
                            messageCount: drift.messageCount + 1,
                            lastActivityAt: at,
                            participantIds: drift.participantIds.includes(senderId)
                                ? drift.participantIds
                                : [...drift.participantIds, senderId],
                        }
                        : drift,
                ),
            },
        })),

    setRelics: (roomId, relics) => set((state) => ({ relics: { ...state.relics, [roomId]: relics } })),

    upsertRelic: (relic) =>
        set((state) => ({
            relics: { ...state.relics, [relic.roomId]: upsert(state.relics[relic.roomId], relic) },
        })),

    setPulse: (pulse) => set((state) => ({ pulse: { ...state.pulse, [pulse.roomId]: pulse } })),

    setMood: (roomId, mood, energy) =>
        set((state) => {
            const current = state.pulse[roomId] ?? { roomId, signals: [], mood, energy };

            return { pulse: { ...state.pulse, [roomId]: { ...current, mood, energy } } };
        }),

    setSignal: (roomId, userId, signal, expiresAt) =>
        set((state) => {
            const current = state.pulse[roomId] ?? { roomId, signals: [], mood: "quiet" as Mood, energy: 0 };
            const others = current.signals.filter((entry) => entry.userId !== userId);
            const signals = signal && expiresAt ? [...others, { userId, signal, expiresAt }] : others;

            return { pulse: { ...state.pulse, [roomId]: { ...current, signals } } };
        }),

    openPanel: (roomId, panel) => set((state) => ({ panel: { ...state.panel, [roomId]: panel } })),
    startDrift: (message) => set({ driftFrom: message }),
    startRelic: (from) => set({ relicFrom: from }),
    openReplay: (roomId) => set({ replayRoomId: roomId }),
    setDragging: (message) => set({ dragging: message }),
    reset: () => set(initial),
}));

const NO_DRIFTS: Drift[] = [];
const NO_RELICS: Relic[] = [];

export const useRoomDrifts = (roomId: string) =>
    useLivingStore((state) => state.drifts[roomId] ?? NO_DRIFTS);

export const useRoomRelics = (roomId: string) =>
    useLivingStore((state) => state.relics[roomId] ?? NO_RELICS);
