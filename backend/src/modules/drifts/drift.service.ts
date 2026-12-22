import { Prisma } from "@database/generated";
import { prisma } from "@database/prisma";
import { AppError } from "@shared/errors/AppError";
import { messageInclude, toMessageResponse } from "@modules/messages/message.types";
import { recordRoomEvent, RoomEventType } from "@modules/replay/room-event";
import { findDrift, getDriftWithStats, listRoomDrifts } from "./drift.repository";

export async function isRoomOwner(roomId: string, userId: string) {
    const membership = await prisma.roomMember.findUnique({
        where: { userId_roomId: { userId, roomId } },
        select: { role: true },
    });

    return membership?.role === "OWNER";
}

export async function listDriftsService(roomId: string) {
    return listRoomDrifts(roomId);
}

//
// A Drift that belongs to this room
//
export async function getRoomDrift(roomId: string, driftId: string) {
    const drift = await findDrift(driftId);

    if (!drift || drift.roomId !== roomId) {
        throw new AppError("Drift not found", 404);
    }

    return drift;
}

//
// Messages can be written in a Drift until it is settled
//
export async function requireActiveDrift(roomId: string, driftId: string) {
    const drift = await getRoomDrift(roomId, driftId);

    if (drift.status !== "ACTIVE") {
        throw new AppError("This Drift is settled. Reopen it to keep talking.", 400);
    }

    return drift;
}

export async function touchDrift(driftId: string) {
    await prisma.drift.update({
        where: { id: driftId },
        data: { lastActivityAt: new Date() },
    });
}

export async function createDriftService(
    roomId: string,
    userId: string,
    originMessageId: string,
    title: string,
) {
    const origin = await prisma.message.findUnique({ where: { id: originMessageId } });

    if (!origin || origin.roomId !== roomId) {
        throw new AppError("Message not found", 404);
    }

    if (origin.driftId) {
        throw new AppError("Drifts start from the main conversation", 400);
    }

    if (origin.isDeleted) {
        throw new AppError("This message was deleted", 400);
    }

    const drift = await prisma.$transaction(async (tx) => {
        const created = await tx.drift.create({
            data: { roomId, originMessageId, creatorId: userId, title },
        });

        await recordRoomEvent(tx, {
            roomId,
            actorId: userId,
            type: RoomEventType.DRIFT_CREATED,
            entityId: created.id,
            metadata: { title, originMessageId },
        });

        return created;
    });

    return (await getDriftWithStats(drift.id))!;
}

//
// Rename, settle or reopen: whoever started it, or a group owner
//
export async function updateDriftService(
    roomId: string,
    driftId: string,
    userId: string,
    changes: { title?: string; status?: "ACTIVE" | "SETTLED" },
) {
    const drift = await getRoomDrift(roomId, driftId);

    if (drift.creator.id !== userId && !(await isRoomOwner(roomId, userId))) {
        throw new AppError("Only whoever started this Drift can change it", 403);
    }

    await prisma.$transaction(async (tx) => {
        await tx.drift.update({ where: { id: driftId }, data: changes });

        if (changes.status === "SETTLED" && drift.status !== "SETTLED") {
            await recordRoomEvent(tx, {
                roomId,
                actorId: userId,
                type: RoomEventType.DRIFT_SETTLED,
                entityId: driftId,
                metadata: { title: changes.title ?? drift.title },
            });
        }
    });

    return (await getDriftWithStats(driftId))!;
}

//
// "Return to source": bring a message from a Drift back to the main
// conversation as a returning signal. Each message comes back once.
//
export async function returnToSourceService(
    roomId: string,
    driftId: string,
    messageId: string,
    userId: string,
) {
    const drift = await getRoomDrift(roomId, driftId);
    const source = await prisma.message.findUnique({ where: { id: messageId } });

    if (!source || source.driftId !== driftId) {
        throw new AppError("Message not found in this Drift", 404);
    }

    if (source.isDeleted) {
        throw new AppError("This message was deleted", 400);
    }

    try {
        const returned = await prisma.$transaction(async (tx) => {
            const message = await tx.message.create({
                data: {
                    roomId,
                    senderId: userId,
                    type: source.type,
                    content: source.content,
                    fileUrl: source.fileUrl,
                    fileName: source.fileName,
                    fileSize: source.fileSize,
                    returnedFromId: source.id,
                },
                include: messageInclude,
            });

            await recordRoomEvent(tx, {
                roomId,
                actorId: userId,
                type: RoomEventType.DRIFT_RETURNED,
                entityId: driftId,
                metadata: { title: drift.title, messageId: message.id },
            });

            return message;
        });

        return {
            message: toMessageResponse(returned),
            drift: (await getDriftWithStats(driftId))!,
        };
    } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            throw new AppError("This message is already back in the main conversation", 409);
        }

        throw error;
    }
}
