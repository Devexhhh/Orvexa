import { Request, Response } from "express";
import { z } from "zod";
import { AppError } from "@shared/errors/AppError";
import { isRoomMemberService } from "@modules/rooms/room.service";
import { getRoomMessagesService } from "@modules/messages/message.service";
import { getMessagesQuerySchema } from "@modules/messages/message.schema";
import { broadcastMessage } from "@socket/utils/broadcast";
import { SocketEvent } from "@socket/types/event.types";
import { recordPulseActivity } from "@modules/pulse/pulse.service";
import {
    createDriftService,
    getRoomDrift,
    listDriftsService,
    returnToSourceService,
    updateDriftService,
} from "./drift.service";

const titleSchema = z.string().trim().min(1, "Give the Drift a title").max(80);

const createDriftSchema = z.object({
    originMessageId: z.string().min(1),
    title: titleSchema,
});

const updateDriftSchema = z
    .object({
        title: titleSchema.optional(),
        status: z.enum(["ACTIVE", "SETTLED"]).optional(),
    })
    .refine((changes) => changes.title !== undefined || changes.status !== undefined, {
        message: "Nothing to change",
    });

const returnSchema = z.object({ messageId: z.string().min(1) });

export async function requireRoomMember(req: Request) {
    const roomId = String(req.params.roomId);

    if (!(await isRoomMemberService(roomId, req.userId!))) {
        throw new AppError("Access denied", 403);
    }

    return roomId;
}

export function parseBody<T>(schema: z.ZodType<T>, body: unknown): T {
    const result = schema.safeParse(body);

    if (!result.success) {
        throw new AppError(result.error.issues[0]?.message ?? "Invalid request", 400);
    }

    return result.data;
}

export async function listDriftsController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);

    res.json({ success: true, drifts: await listDriftsService(roomId) });
}

export async function createDriftController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const { originMessageId, title } = parseBody(createDriftSchema, req.body);
    const drift = await createDriftService(roomId, req.userId!, originMessageId, title);

    await broadcastMessage(roomId, SocketEvent.DRIFT_CREATED, drift);
    await recordPulseActivity(roomId, "drift");

    res.status(201).json({ success: true, drift });
}

export async function updateDriftController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const changes = parseBody(updateDriftSchema, req.body);
    const drift = await updateDriftService(roomId, String(req.params.driftId), req.userId!, changes);

    await broadcastMessage(roomId, SocketEvent.DRIFT_UPDATED, drift);

    res.json({ success: true, drift });
}

export async function getDriftMessagesController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const drift = await getRoomDrift(roomId, String(req.params.driftId));
    const query = getMessagesQuerySchema.safeParse(req.query);

    if (!query.success) {
        throw new AppError("Invalid limit or cursor", 400);
    }

    const { limit, cursor } = query.data;
    const { messages, savedIds } = await getRoomMessagesService(roomId, req.userId!, limit, cursor, drift.id);

    res.json({ success: true, messages, savedIds, hasMore: messages.length === limit });
}

export async function returnToSourceController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const driftId = String(req.params.driftId);
    const { messageId } = parseBody(returnSchema, req.body);
    const { message, drift } = await returnToSourceService(roomId, driftId, messageId, req.userId!);

    await broadcastMessage(roomId, SocketEvent.MESSAGE_RECEIVED, message);
    await broadcastMessage(roomId, SocketEvent.DRIFT_RETURNED, {
        roomId,
        driftId,
        sourceId: messageId,
        messageId: message.id,
    });
    await broadcastMessage(roomId, SocketEvent.DRIFT_UPDATED, drift);
    await recordPulseActivity(roomId, "return");

    res.status(201).json({ success: true, message, drift });
}
