import { MessageType, ReplyPreview } from "./message";

interface Person {
    id: string;
    username: string;
    avatar?: string | null;
}

//
// Drift: a side conversation branching off one message
//
export interface Drift {
    id: string;
    roomId: string;
    originMessageId: string;
    title: string;
    status: "ACTIVE" | "SETTLED";
    createdAt: string;
    lastActivityAt: string;
    creator: Person;
    originMessage: ReplyPreview;
    messageCount: number;
    returnedCount: number;
    participantIds: string[];
}

//
// Relic: a lasting object made from messages
//
export type RelicType = "MEMORY" | "DECISION" | "PLAN" | "COLLECTION" | "QUOTE" | "MILESTONE";
export type RelicStatus = "ACTIVE" | "COMPLETED" | "ARCHIVED";

export interface RelicItem {
    id: string;
    createdAt: string;
    addedBy: { id: string; username: string };
    message: {
        id: string;
        type: MessageType;
        content: string;
        fileUrl?: string | null;
        fileName?: string | null;
        isDeleted: boolean;
        createdAt: string;
        driftId?: string | null;
        sender: Person;
    };
}

export interface RelicMetadata {
    note?: string | null;
    // Decision
    question?: string;
    options?: { id: string; label: string }[];
    decidedOptionId?: string;
    decidedById?: string;
    // Plan
    date?: string | null;
    place?: string | null;
    tasks?: { id: string; label: string; doneById?: string | null }[];
    participantIds?: string[];
    // A Memory that started as a Plan
    fromPlan?: boolean;
}

export interface Relic {
    id: string;
    roomId: string;
    title: string;
    type: RelicType;
    status: RelicStatus;
    metadata: RelicMetadata;
    createdAt: string;
    updatedAt: string;
    completedAt?: string | null;
    creator: Person;
    items: RelicItem[];
    votes: { userId: string; optionId: string }[];
    activity: {
        id: string;
        type: string;
        data?: Record<string, string | null> | null;
        createdAt: string;
        actor?: { id: string; username: string } | null;
    }[];
}

//
// Pulse: a room's atmosphere
//
export type Signal = "PRESENT" | "ENERGIZED" | "QUIET";
export type Mood = "quiet" | "focused" | "active" | "collaborative" | "celebratory";

export interface RoomSignal {
    userId: string;
    signal: Signal;
    expiresAt: number;
}

export interface Pulse {
    roomId: string;
    mood: Mood;
    energy: number;
    signals: RoomSignal[];
}

//
// Replay: a room's history as chapters of moments
//
export interface Moment {
    id: string;
    type: string;
    at: string;
    actor: Person | null;
    title: string;
    detail?: string;
    entityId?: string | null;
    count?: number;
}

export interface Chapter {
    key: string;
    number: number;
    title: string;
    autoTitle: string;
    summary: string;
    startsAt: string;
    endsAt: string;
    moments: Moment[];
}

export interface Replay {
    room: { id: string; name: string; createdAt: string };
    stats: { messages: number; drifts: number; relics: number; members: number };
    chapters: Chapter[];
}
