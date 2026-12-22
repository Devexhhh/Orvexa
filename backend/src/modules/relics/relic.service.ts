import { randomUUID } from "crypto";
import { Prisma, RelicStatus, RelicType } from "@database/generated";
import { prisma } from "@database/prisma";
import { AppError } from "@shared/errors/AppError";
import { recordRoomEvent, RoomEventType } from "@modules/replay/room-event";

//
// What a Relic's `metadata` holds, by type
//
export interface DecisionData {
    question: string;
    options: { id: string; label: string }[];
    decidedOptionId?: string;
    decidedById?: string;
}

export interface PlanData {
    date?: string | null;
    place?: string | null;
    tasks: { id: string; label: string; doneById?: string | null }[];
    participantIds: string[];
}

type Metadata = Record<string, unknown> & { note?: string | null };

export const relicInclude = {
    creator: { select: { id: true, username: true, avatar: true } },
    items: {
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            createdAt: true,
            addedBy: { select: { id: true, username: true } },
            message: {
                select: {
                    id: true,
                    type: true,
                    content: true,
                    fileUrl: true,
                    fileName: true,
                    isDeleted: true,
                    createdAt: true,
                    driftId: true,
                    sender: { select: { id: true, username: true, avatar: true } },
                },
            },
        },
    },
    votes: { select: { userId: true, optionId: true } },
    activity: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
            id: true,
            type: true,
            data: true,
            createdAt: true,
            actor: { select: { id: true, username: true } },
        },
    },
} satisfies Prisma.RelicInclude;

export type RelicResponse = Prisma.RelicGetPayload<{ include: typeof relicInclude }>;

const newId = () => randomUUID().slice(0, 8);

export async function listRelicsService(roomId: string) {
    return prisma.relic.findMany({
        where: { roomId },
        include: relicInclude,
        orderBy: { createdAt: "asc" },
    });
}

async function getRoomRelic(roomId: string, relicId: string) {
    const relic = await prisma.relic.findUnique({ where: { id: relicId } });

    if (!relic || relic.roomId !== roomId) {
        throw new AppError("Relic not found", 404);
    }

    return relic;
}

//
// Messages must come from this room (its main conversation or a Drift)
//
async function requireRoomMessages(roomId: string, messageIds: string[]) {
    if (messageIds.length === 0) {
        return;
    }

    const found = await prisma.message.count({
        where: { id: { in: messageIds }, roomId, isDeleted: false },
    });

    if (found !== new Set(messageIds).size) {
        throw new AppError("Some of those messages are not in this conversation", 400);
    }
}

export interface CreateRelicInput {
    type: RelicType;
    title: string;
    note?: string;
    messageIds: string[];
    question?: string;
    options?: string[];
    date?: string;
    place?: string;
    tasks?: string[];
}

function initialMetadata(input: CreateRelicInput, userId: string): Metadata {
    const note = input.note || null;

    if (input.type === "DECISION") {
        const options = (input.options ?? []).map((label) => ({ id: newId(), label }));

        if (options.length < 2) {
            throw new AppError("A decision needs at least two options", 400);
        }

        return { note, question: input.question || input.title, options } satisfies Metadata & DecisionData;
    }

    if (input.type === "PLAN") {
        return {
            note,
            date: input.date || null,
            place: input.place || null,
            tasks: (input.tasks ?? []).map((label) => ({ id: newId(), label, doneById: null })),
            participantIds: [userId],
        } satisfies Metadata & PlanData;
    }

    return { note };
}

export async function createRelicService(roomId: string, userId: string, input: CreateRelicInput) {
    await requireRoomMessages(roomId, input.messageIds);

    return prisma.$transaction(async (tx) => {
        const relic = await tx.relic.create({
            data: {
                roomId,
                creatorId: userId,
                type: input.type,
                title: input.title,
                metadata: initialMetadata(input, userId) as Prisma.InputJsonObject,
                items: {
                    create: [...new Set(input.messageIds)].map((messageId) => ({ messageId, addedById: userId })),
                },
                activity: { create: { actorId: userId, type: "created" } },
            },
        });

        await recordRoomEvent(tx, {
            roomId,
            actorId: userId,
            type: RoomEventType.RELIC_CREATED,
            entityId: relic.id,
            metadata: { title: relic.title, relicType: relic.type },
        });

        return tx.relic.findUniqueOrThrow({ where: { id: relic.id }, include: relicInclude });
    });
}

//
// Runs `change` with the Relic row locked, so two people ticking tasks or
// voting at the same moment never overwrite each other's metadata
//
async function mutateRelic(
    roomId: string,
    relicId: string,
    change: (
        relic: Awaited<ReturnType<typeof getRoomRelic>>,
        tx: Prisma.TransactionClient,
    ) => Promise<{
        data?: Prisma.RelicUpdateInput;
        activity?: { type: string; data?: Prisma.InputJsonValue };
    } | void>,
    actorId: string,
) {
    await getRoomRelic(roomId, relicId);

    return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Relic" WHERE id = ${relicId} FOR UPDATE`;

        const relic = await tx.relic.findUniqueOrThrow({ where: { id: relicId } });
        const result = await change(relic, tx);

        if (result?.data) {
            await tx.relic.update({ where: { id: relicId }, data: result.data });
        }

        if (result?.activity) {
            await tx.relicActivity.create({
                data: { relicId, actorId, type: result.activity.type, data: result.activity.data },
            });
        }

        return tx.relic.findUniqueOrThrow({ where: { id: relicId }, include: relicInclude });
    });
}

function requireActive(relic: { status: RelicStatus }) {
    if (relic.status !== "ACTIVE") {
        throw new AppError("This Relic is finished. Reopen it to change it.", 400);
    }
}

export async function updateRelicService(
    roomId: string,
    relicId: string,
    userId: string,
    changes: { title?: string; note?: string | null; date?: string | null; place?: string | null; status?: "ACTIVE" | "ARCHIVED" },
) {
    return mutateRelic(roomId, relicId, async (relic) => {
        const metadata = relic.metadata as Metadata;
        const data: Prisma.RelicUpdateInput = {};
        let activity: string = "edited";

        if (changes.title !== undefined) {
            data.title = changes.title;
            activity = "renamed";
        }

        const metaChanges: Metadata = {};

        for (const key of ["note", "date", "place"] as const) {
            if (changes[key] !== undefined) {
                metaChanges[key] = changes[key] || null;
            }
        }

        if (Object.keys(metaChanges).length > 0) {
            data.metadata = { ...metadata, ...metaChanges } as Prisma.InputJsonObject;
        }

        if (changes.status === "ARCHIVED") {
            data.status = "ARCHIVED";
            activity = "archived";
        } else if (changes.status === "ACTIVE" && relic.status !== "ACTIVE") {
            data.status = "ACTIVE";
            data.completedAt = null;
            activity = "restored";
        }

        return { data, activity: { type: activity, data: { title: changes.title ?? null } } };
    }, userId);
}

export async function addRelicItemService(roomId: string, relicId: string, userId: string, messageId: string) {
    await requireRoomMessages(roomId, [messageId]);

    return mutateRelic(roomId, relicId, async (relic, tx) => {
        if (relic.status === "ARCHIVED") {
            throw new AppError("This Relic is archived. Restore it to add to it.", 400);
        }

        try {
            await tx.relicItem.create({ data: { relicId, messageId, addedById: userId } });
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                throw new AppError("That message is already in this Relic", 409);
            }

            throw error;
        }

        return { activity: { type: "item_added" } };
    }, userId);
}

export async function removeRelicItemService(roomId: string, relicId: string, userId: string, messageId: string) {
    return mutateRelic(roomId, relicId, async (_relic, tx) => {
        const { count } = await tx.relicItem.deleteMany({ where: { relicId, messageId } });

        if (count === 0) {
            throw new AppError("That message is not in this Relic", 404);
        }

        return { activity: { type: "item_removed" } };
    }, userId);
}

export async function voteService(roomId: string, relicId: string, userId: string, optionId: string | null) {
    return mutateRelic(roomId, relicId, async (relic, tx) => {
        if (relic.type !== "DECISION") {
            throw new AppError("Only decisions can be voted on", 400);
        }

        requireActive(relic);

        if (optionId === null) {
            await tx.relicVote.deleteMany({ where: { relicId, userId } });

            return;
        }

        const { options } = relic.metadata as unknown as DecisionData;

        if (!options.some((option) => option.id === optionId)) {
            throw new AppError("That option is not part of this decision", 400);
        }

        await tx.relicVote.upsert({
            where: { relicId_userId: { relicId, userId } },
            create: { relicId, userId, optionId },
            update: { optionId },
        });

        return { activity: { type: "voted" } };
    }, userId);
}

//
// Confirm the outcome of a decision. It is then completed, and the room's
// history remembers who confirmed what.
//
export async function decideService(roomId: string, relicId: string, userId: string, optionId: string) {
    return mutateRelic(roomId, relicId, async (relic, tx) => {
        if (relic.type !== "DECISION") {
            throw new AppError("Only decisions can be decided", 400);
        }

        requireActive(relic);

        const metadata = relic.metadata as unknown as DecisionData & Metadata;
        const option = metadata.options.find((entry) => entry.id === optionId);

        if (!option) {
            throw new AppError("That option is not part of this decision", 400);
        }

        await recordRoomEvent(tx, {
            roomId,
            actorId: userId,
            type: RoomEventType.DECISION_MADE,
            entityId: relicId,
            metadata: { title: relic.title, decision: option.label },
        });

        return {
            data: {
                status: "COMPLETED",
                completedAt: new Date(),
                metadata: { ...metadata, decidedOptionId: optionId, decidedById: userId },
            },
            activity: { type: "decided", data: { decision: option.label } },
        };
    }, userId);
}

export async function addTaskService(roomId: string, relicId: string, userId: string, label: string) {
    return mutateRelic(roomId, relicId, async (relic) => {
        if (relic.type !== "PLAN") {
            throw new AppError("Only plans have tasks", 400);
        }

        requireActive(relic);

        const metadata = relic.metadata as unknown as PlanData & Metadata;

        return {
            data: {
                metadata: { ...metadata, tasks: [...metadata.tasks, { id: newId(), label, doneById: null }] },
            },
            activity: { type: "task_added", data: { label } },
        };
    }, userId);
}

export async function setTaskDoneService(roomId: string, relicId: string, userId: string, taskId: string, done: boolean) {
    return mutateRelic(roomId, relicId, async (relic) => {
        requireActive(relic);

        const metadata = relic.metadata as unknown as PlanData & Metadata;
        const task = metadata.tasks?.find((entry) => entry.id === taskId);

        if (!task) {
            throw new AppError("Task not found", 404);
        }

        return {
            data: {
                metadata: {
                    ...metadata,
                    tasks: metadata.tasks.map((entry) =>
                        entry.id === taskId ? { ...entry, doneById: done ? userId : null } : entry,
                    ),
                },
            },
            activity: { type: done ? "task_done" : "task_undone", data: { label: task.label } },
        };
    }, userId);
}

export async function setJoinedService(roomId: string, relicId: string, userId: string, joined: boolean) {
    return mutateRelic(roomId, relicId, async (relic) => {
        if (relic.type !== "PLAN") {
            throw new AppError("Only plans have participants", 400);
        }

        requireActive(relic);

        const metadata = relic.metadata as unknown as PlanData & Metadata;
        const others = metadata.participantIds.filter((id) => id !== userId);

        return {
            data: { metadata: { ...metadata, participantIds: joined ? [...others, userId] : others } },
            activity: { type: joined ? "joined" : "left" },
        };
    }, userId);
}

//
// Finish a Relic. A Plan that happened evolves into a Memory of it.
//
export async function completeRelicService(roomId: string, relicId: string, userId: string) {
    return mutateRelic(roomId, relicId, async (relic, tx) => {
        requireActive(relic);

        if (relic.type === "DECISION") {
            throw new AppError("Confirm one of the options to finish a decision", 400);
        }

        const evolves = relic.type === "PLAN";

        await recordRoomEvent(tx, {
            roomId,
            actorId: userId,
            type: evolves ? RoomEventType.RELIC_EVOLVED : RoomEventType.RELIC_COMPLETED,
            entityId: relicId,
            metadata: { title: relic.title, relicType: evolves ? "MEMORY" : relic.type },
        });

        return {
            data: {
                status: "COMPLETED",
                completedAt: new Date(),
                ...(evolves ? { type: "MEMORY", metadata: { ...(relic.metadata as Metadata), fromPlan: true } } : {}),
            },
            activity: { type: evolves ? "evolved" : "completed" },
        };
    }, userId);
}
