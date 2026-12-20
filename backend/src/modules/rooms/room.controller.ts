import { Request, Response } from "express";
import { AppError } from "@shared/errors/AppError";
import {
    createRoomService,
    addMemberService,
    createOrGetDirectRoomService,
    ensureSavedRoomService,
    getUserConversationsService,
    removeMemberService,
    renameRoomService,
} from "./room.service";
import {
    addMemberSchema,
    createDirectRoomSchema,
    roomNameSchema,
} from "./room.schema";
import {
    notifyMemberAdded,
    notifyMemberRemoved,
    notifyRoomAdded,
    notifyRoomRenamed,
} from "@socket/emitters/room.emitter";
import { notifyRoomInvite } from "@socket/emitters/notification.emitter";

//
// Express 5 forwards rejected promises to errorMiddleware,
// which maps AppError to its status code
//
function parseRoomName(body: unknown) {
    const parsed = roomNameSchema.safeParse(body);

    if (!parsed.success) {
        throw new AppError("Room name must be 1 to 100 characters", 400);
    }

    return parsed.data;
}

export async function createRoomController(req: Request, res: Response) {
    const room = await createRoomService(parseRoomName(req.body), req.userId!);

    //
    // Subscribe the creator's sockets (all tabs) and show it there
    //
    await notifyRoomAdded(req.userId!, room.id, room);

    return res.status(201).json({
        success: true,
        room,
    });
}

export async function renameRoomController(req: Request, res: Response) {
    const roomId = String(req.params.roomId);
    const { name } = parseRoomName(req.body);

    await renameRoomService(roomId, req.userId!, name);
    await notifyRoomRenamed(roomId, name);

    return res.status(200).json({
        success: true,
        room: { id: roomId, name },
    });
}

export async function createDirectRoomController(
    req: Request,
    res: Response,
) {
    const parsed = createDirectRoomSchema.safeParse(req.body);

    if (!parsed.success) {
        throw new AppError("targetUserId is required", 400);
    }

    const { targetUserId } = parsed.data;
    const result = await createOrGetDirectRoomService(req.userId!, targetUserId);

    //
    // New DM: make it appear for the other user too
    //
    if (result.created && result.targetConversation) {
        await notifyRoomAdded(
            req.userId!,
            result.conversation.id,
            result.conversation,
        );

        await notifyRoomAdded(
            targetUserId,
            result.conversation.id,
            result.targetConversation,
        );
    }

    return res.status(result.created ? 201 : 200).json({
        success: true,
        room: result.conversation,
    });
}

export async function getUserConversationsController(
    req: Request,
    res: Response,
) {
    const savedRoom = await ensureSavedRoomService(req.userId!);

    if (savedRoom) {
        await notifyRoomAdded(req.userId!, savedRoom.id, savedRoom);
    }

    const conversations = await getUserConversationsService(req.userId!);

    return res.status(200).json({
        success: true,
        conversations,
    });
}

export async function addMemberController(req: Request, res: Response) {
    const parsed = addMemberSchema.safeParse(req.body);

    if (!parsed.success) {
        throw new AppError("userId is required", 400);
    }

    const roomId = String(req.params.roomId);

    const { room, membership, member, conversation } = await addMemberService(
        roomId,
        req.userId!,
        parsed.data.userId,
    );

    await notifyMemberAdded(roomId, member, conversation);
    await notifyRoomInvite(member.id, req.userId!, room);

    return res.status(201).json({
        success: true,
        membership,
        member,
    });
}

export async function removeMemberController(req: Request, res: Response) {
    const roomId = String(req.params.roomId);
    const targetUserId = String(req.params.userId);

    const { newOwnerId } = await removeMemberService(
        roomId,
        req.userId!,
        targetUserId,
    );

    await notifyMemberRemoved(roomId, targetUserId, newOwnerId);

    return res.status(200).json({
        success: true,
    });
}
