import { Request, Response } from "express";
import { z } from "zod";
import { broadcastMessage } from "@socket/utils/broadcast";
import { SocketEvent } from "@socket/types/event.types";
import { parseBody, requireRoomMember } from "@modules/drifts/drift.controller";
import { recordPulseActivity } from "@modules/pulse/pulse.service";
import {
    addRelicItemService,
    addTaskService,
    completeRelicService,
    createRelicService,
    decideService,
    listRelicsService,
    RelicResponse,
    removeRelicItemService,
    setJoinedService,
    setTaskDoneService,
    updateRelicService,
    voteService,
} from "./relic.service";

const text = (max: number) => z.string().trim().max(max);
const id = z.string().min(1).max(64);

const createSchema = z.object({
    type: z.enum(["MEMORY", "DECISION", "PLAN", "COLLECTION", "QUOTE", "MILESTONE"]),
    title: text(80).min(1, "Give the Relic a name"),
    note: text(500).optional(),
    messageIds: z.array(id).max(50).default([]),
    question: text(200).optional(),
    options: z.array(text(80).min(1)).max(8).optional(),
    date: z.iso.date().optional(),
    place: text(120).optional(),
    tasks: z.array(text(120).min(1)).max(30).optional(),
});

const updateSchema = z.object({
    title: text(80).min(1).optional(),
    note: text(500).nullable().optional(),
    date: z.iso.date().nullable().optional(),
    place: text(120).nullable().optional(),
    status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
});

const itemSchema = z.object({ messageId: id });
const voteSchema = z.object({ optionId: id.nullable() });
const decideSchema = z.object({ optionId: id });
const taskSchema = z.object({ label: text(120).min(1, "Write the task") });
const taskDoneSchema = z.object({ done: z.boolean() });
const joinSchema = z.object({ joined: z.boolean() });

const relicId = (req: Request) => String(req.params.relicId);

async function announce(roomId: string, relic: RelicResponse, res: Response, status = 200) {
    await broadcastMessage(roomId, SocketEvent.RELIC_UPDATED, relic);
    res.status(status).json({ success: true, relic });
}

export async function listRelicsController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);

    res.json({ success: true, relics: await listRelicsService(roomId) });
}

export async function createRelicController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const relic = await createRelicService(roomId, req.userId!, parseBody(createSchema, req.body));

    await broadcastMessage(roomId, SocketEvent.RELIC_CREATED, relic);
    await recordPulseActivity(roomId, "relic", req.userId);

    res.status(201).json({ success: true, relic });
}

export async function updateRelicController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const changes = parseBody(updateSchema, req.body);

    await announce(roomId, await updateRelicService(roomId, relicId(req), req.userId!, changes), res);
}

export async function addItemController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const { messageId } = parseBody(itemSchema, req.body);

    await announce(roomId, await addRelicItemService(roomId, relicId(req), req.userId!, messageId), res);
}

export async function removeItemController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const messageId = String(req.params.messageId);

    await announce(roomId, await removeRelicItemService(roomId, relicId(req), req.userId!, messageId), res);
}

export async function voteController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const { optionId } = parseBody(voteSchema, req.body);

    await announce(roomId, await voteService(roomId, relicId(req), req.userId!, optionId), res);
}

export async function decideController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const { optionId } = parseBody(decideSchema, req.body);

    await announce(roomId, await decideService(roomId, relicId(req), req.userId!, optionId), res);
    await recordPulseActivity(roomId, "celebration", req.userId);
}

export async function addTaskController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const { label } = parseBody(taskSchema, req.body);

    await announce(roomId, await addTaskService(roomId, relicId(req), req.userId!, label), res);
}

export async function setTaskDoneController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const { done } = parseBody(taskDoneSchema, req.body);
    const taskId = String(req.params.taskId);

    await announce(roomId, await setTaskDoneService(roomId, relicId(req), req.userId!, taskId, done), res);
}

export async function setJoinedController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);
    const { joined } = parseBody(joinSchema, req.body);

    await announce(roomId, await setJoinedService(roomId, relicId(req), req.userId!, joined), res);
}

export async function completeRelicController(req: Request, res: Response) {
    const roomId = await requireRoomMember(req);

    await announce(roomId, await completeRelicService(roomId, relicId(req), req.userId!), res);
    await recordPulseActivity(roomId, "celebration", req.userId);
}
