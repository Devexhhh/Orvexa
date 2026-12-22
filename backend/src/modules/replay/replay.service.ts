import { prisma } from "@database/prisma";
import { AppError } from "@shared/errors/AppError";
import { RoomEventType } from "./room-event";

//
// Replay turns a room's history into chapters of moments. Moments come
// from RoomEvents (Drifts, Relics, decisions) plus what the room already
// knows: when it was made, who joined, its first message, its busiest days.
// No message is read beyond the first one's opening words.
//

type Actor = { id: string; username: string; avatar: string | null } | null;

export type MomentType =
    | "ROOM_CREATED"
    | "MEMBERS_JOINED"
    | "FIRST_MESSAGE"
    | "BUSY_DAY"
    | `${RoomEventType}`
    | "NOW";

export interface Moment {
    id: string;
    type: MomentType;
    at: string;
    actor: Actor;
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

// A quiet gap this long starts a new chapter
const CHAPTER_GAP_MS = 2 * 24 * 60 * 60 * 1000;
const MOMENTS_PER_CHAPTER = 6;
const BUSY_DAY_MIN = 8;
const BUSY_DAYS_SHOWN = 3;

const userSelect = { id: true, username: true, avatar: true } as const;

const last = <T>(items: T[]): T | undefined => items[items.length - 1];

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

function describeEvent(type: string, metadata: Record<string, string>): { title: string; detail?: string } {
    switch (type) {
        case RoomEventType.DRIFT_CREATED:
            return { title: `A Drift began: ${metadata.title}` };
        case RoomEventType.DRIFT_RETURNED:
            return { title: `${metadata.title} sent something back`, detail: "A message returned to the main conversation" };
        case RoomEventType.DRIFT_SETTLED:
            return { title: `${metadata.title} settled`, detail: "The Drift came to rest" };
        case RoomEventType.RELIC_CREATED:
            return { title: `A Relic was made: ${metadata.title}`, detail: (metadata.relicType ?? "").toLowerCase() };
        case RoomEventType.RELIC_COMPLETED:
            return { title: `${metadata.title} was completed` };
        case RoomEventType.RELIC_EVOLVED:
            return { title: `${metadata.title} became a memory`, detail: "The plan happened" };
        case RoomEventType.DECISION_MADE:
            return { title: `Decided: ${metadata.decision}`, detail: metadata.title };
        default:
            return { title: "Something happened" };
    }
}

function autoTitle(moments: Moment[], index: number, isLast: boolean) {
    const has = (...types: MomentType[]) => moments.some((moment) => types.includes(moment.type));

    if (index === 0) {
        return "The beginning";
    }

    if (has("DECISION_MADE")) {
        return "Decisions";
    }

    if (has("DRIFT_CREATED", "DRIFT_RETURNED")) {
        return "The branching";
    }

    if (has("RELIC_CREATED", "RELIC_COMPLETED", "RELIC_EVOLVED")) {
        return "Keeping what matters";
    }

    if (has("BUSY_DAY")) {
        return "The busy stretch";
    }

    if (has("MEMBERS_JOINED")) {
        return "New faces";
    }

    return isLast ? "Where things are now" : "Carrying on";
}

function summarize(moments: Moment[]) {
    const count = (...types: MomentType[]) => moments.filter((moment) => types.includes(moment.type)).length;
    const parts: string[] = [];
    const drifts = count("DRIFT_CREATED");
    const relics = count("RELIC_CREATED");
    const decisions = count("DECISION_MADE");
    const returns = count("DRIFT_RETURNED");
    const joined = moments
        .filter((moment) => moment.type === "MEMBERS_JOINED")
        .reduce((sum, moment) => sum + (moment.count ?? 0), 0);
    const busiest = moments
        .filter((moment) => moment.type === "BUSY_DAY")
        .reduce((sum, moment) => sum + (moment.count ?? 0), 0);

    if (joined) parts.push(`${plural(joined, "person", "people")} joined`);
    if (busiest) parts.push(`${plural(busiest, "message")} on the busiest days`);
    if (drifts) parts.push(`${plural(drifts, "Drift")} started`);
    if (returns) parts.push(`${plural(returns, "message")} returned`);
    if (relics) parts.push(`${plural(relics, "Relic")} made`);
    if (decisions) parts.push(`${plural(decisions, "decision")} confirmed`);

    if (parts.length === 0) {
        return "The conversation carried on.";
    }

    const sentence = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${last(parts)}`;

    return `${sentence[0].toUpperCase()}${sentence.slice(1)}.`;
}

export async function getReplayService(roomId: string) {
    const room = await prisma.room.findUnique({
        where: { id: roomId },
        select: {
            id: true,
            name: true,
            createdAt: true,
            savedForId: true,
            members: {
                orderBy: { joinedAt: "asc" },
                select: { joinedAt: true, role: true, user: { select: userSelect } },
            },
        },
    });

    if (!room) {
        throw new AppError("Room not found", 404);
    }

    const [events, firstMessage, days, overrides, totals] = await Promise.all([
        prisma.roomEvent.findMany({
            where: { roomId },
            orderBy: { createdAt: "asc" },
            include: { actor: { select: userSelect } },
        }),
        prisma.message.findFirst({
            where: { roomId, driftId: null, isDeleted: false },
            orderBy: { createdAt: "asc" },
            select: { id: true, content: true, type: true, createdAt: true, sender: { select: userSelect } },
        }),
        prisma.$queryRaw<{ day: Date; count: bigint }[]>`
            SELECT date_trunc('day', "createdAt") AS day, COUNT(*) AS count
            FROM "Message"
            WHERE "roomId" = ${roomId} AND "isDeleted" = false
            GROUP BY day
            ORDER BY count DESC
            LIMIT ${BUSY_DAYS_SHOWN}`,
        prisma.roomChapter.findMany({ where: { roomId } }),
        Promise.all([
            prisma.message.count({ where: { roomId, isDeleted: false } }),
            prisma.drift.count({ where: { roomId } }),
            prisma.relic.count({ where: { roomId } }),
        ]),
    ]);

    const owner = room.members.find((member) => member.role === "OWNER")?.user ?? room.members[0]?.user ?? null;
    const moments: Moment[] = [
        {
            id: `room:${room.id}`,
            type: "ROOM_CREATED",
            at: room.createdAt.toISOString(),
            actor: owner,
            title: "The room was created",
            detail: room.name,
        },
    ];

    //
    // People who joined on the same day arrive together
    //
    const joinsByDay = new Map<string, typeof room.members>();

    for (const member of room.members) {
        // The founders are part of the first moment
        if (member.joinedAt.getTime() - room.createdAt.getTime() < 60_000) {
            continue;
        }

        const day = member.joinedAt.toISOString().slice(0, 10);

        joinsByDay.set(day, [...(joinsByDay.get(day) ?? []), member]);
    }

    for (const [day, members] of joinsByDay) {
        moments.push({
            id: `join:${day}`,
            type: "MEMBERS_JOINED",
            at: members[0].joinedAt.toISOString(),
            actor: members[0].user,
            title: members.length === 1 ? `${members[0].user.username} joined` : `${plural(members.length, "person", "people")} joined`,
            detail: members.map((member) => member.user.username).join(", "),
            count: members.length,
        });
    }

    if (firstMessage) {
        const opening = firstMessage.type === "TEXT" ? firstMessage.content : firstMessage.type === "IMAGE" ? "A photo" : "A file";

        moments.push({
            id: `first:${firstMessage.id}`,
            type: "FIRST_MESSAGE",
            at: firstMessage.createdAt.toISOString(),
            actor: firstMessage.sender,
            title: "The first message",
            detail: opening.length > 140 ? `${opening.slice(0, 140)}…` : opening,
            entityId: firstMessage.id,
        });
    }

    for (const { day, count } of days) {
        if (Number(count) < BUSY_DAY_MIN) {
            continue;
        }

        moments.push({
            id: `busy:${day.toISOString().slice(0, 10)}`,
            type: "BUSY_DAY",
            // Midday, so it sorts among that day's moments
            at: new Date(day.getTime() + 12 * 60 * 60 * 1000).toISOString(),
            actor: null,
            title: "A busy day",
            detail: `${plural(Number(count), "message")} in one day`,
            count: Number(count),
        });
    }

    for (const event of events) {
        moments.push({
            id: event.id,
            type: event.type as MomentType,
            at: event.createdAt.toISOString(),
            actor: event.actor,
            entityId: event.entityId,
            ...describeEvent(event.type, (event.metadata ?? {}) as Record<string, string>),
        });
    }

    moments.sort((a, b) => a.at.localeCompare(b.at));

    //
    // Group into chapters at long quiet gaps, or when one gets crowded
    //
    const groups: Moment[][] = [];

    for (const moment of moments) {
        const current = last(groups);
        const previous = current && last(current);

        if (
            !current ||
            new Date(moment.at).getTime() - new Date(previous!.at).getTime() > CHAPTER_GAP_MS ||
            current.length >= MOMENTS_PER_CHAPTER
        ) {
            groups.push([moment]);
        } else {
            current.push(moment);
        }
    }

    const now = new Date().toISOString();

    last(groups)!.push({
        id: "now",
        type: "NOW",
        at: now,
        actor: null,
        title: "Today",
        detail: "The room's current chapter",
    });

    const titles = new Map(overrides.map((chapter) => [chapter.key, chapter.title]));

    const chapters: Chapter[] = groups.map((group, index) => {
        const automatic = autoTitle(group, index, index === groups.length - 1);

        return {
            key: group[0].id,
            number: index + 1,
            title: titles.get(group[0].id) ?? automatic,
            autoTitle: automatic,
            summary: summarize(group),
            startsAt: group[0].at,
            endsAt: last(group)!.at,
            moments: group,
        };
    });

    const [messages, drifts, relics] = totals;

    return {
        room: { id: room.id, name: room.name, createdAt: room.createdAt },
        stats: { messages, drifts, relics, members: room.members.length },
        chapters,
    };
}

//
// Members can rename a chapter; an empty title brings back the automatic one
//
export async function renameChapterService(roomId: string, key: string, title: string) {
    if (!title) {
        await prisma.roomChapter.deleteMany({ where: { roomId, key } });

        return;
    }

    await prisma.roomChapter.upsert({
        where: { roomId_key: { roomId, key } },
        create: { roomId, key, title },
        update: { title },
    });
}
