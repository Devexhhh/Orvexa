import { prisma } from "@database/prisma";

export const driftSelect = {
    id: true,
    roomId: true,
    originMessageId: true,
    title: true,
    status: true,
    createdAt: true,
    lastActivityAt: true,
    creator: {
        select: {
            id: true,
            username: true,
            avatar: true,
        },
    },
    originMessage: {
        select: {
            id: true,
            type: true,
            content: true,
            isDeleted: true,
            sender: { select: { id: true, username: true } },
        },
    },
} as const;

type DriftRow = NonNullable<Awaited<ReturnType<typeof findDrift>>>;

//
// Counts and who took part, for the drift cards
//
async function withStats(drifts: DriftRow[]) {
    if (drifts.length === 0) {
        return [];
    }

    const ids = drifts.map((drift) => drift.id);

    const [counts, returns, senders] = await Promise.all([
        prisma.message.groupBy({
            by: ["driftId"],
            where: { driftId: { in: ids } },
            _count: { _all: true },
        }),
        prisma.message.findMany({
            where: { returnedFrom: { driftId: { in: ids } } },
            select: { returnedFrom: { select: { driftId: true } } },
        }),
        prisma.message.findMany({
            where: { driftId: { in: ids }, isDeleted: false },
            distinct: ["driftId", "senderId"],
            select: { driftId: true, senderId: true },
        }),
    ]);

    return drifts.map((drift) => ({
        ...drift,
        messageCount: counts.find((count) => count.driftId === drift.id)?._count._all ?? 0,
        returnedCount: returns.filter((row) => row.returnedFrom?.driftId === drift.id).length,
        participantIds: [
            ...new Set([
                drift.creator.id,
                ...senders.filter((row) => row.driftId === drift.id).map((row) => row.senderId),
            ]),
        ],
    }));
}

export type DriftResponse = Awaited<ReturnType<typeof withStats>>[number];

export function findDrift(driftId: string) {
    return prisma.drift.findUnique({
        where: { id: driftId },
        select: driftSelect,
    });
}

export async function getDriftWithStats(driftId: string) {
    const drift = await findDrift(driftId);

    return drift ? (await withStats([drift]))[0] : null;
}

export async function listRoomDrifts(roomId: string) {
    const drifts = await prisma.drift.findMany({
        where: { roomId },
        select: driftSelect,
        orderBy: { createdAt: "asc" },
    });

    return withStats(drifts);
}
