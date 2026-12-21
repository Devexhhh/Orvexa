import { Request, Response } from "express";
import { AppError } from "@shared/errors/AppError";
import { isRoomMemberService } from "@modules/rooms/room.service";
import { getRoomMessagesService, getUnreadCountService } from "./message.service";
import { getMessagesQuerySchema } from "./message.schema";

async function requireMembership(req: Request) {
    const roomId = String(req.params.roomId);

    if (!(await isRoomMemberService(roomId, req.userId!))) {
        throw new AppError("Access denied", 403);
    }

    return roomId;
}

//
// Express 5 forwards rejected promises to errorMiddleware
//
export async function getRoomMessagesController(req: Request, res: Response) {
    const roomId = await requireMembership(req);
    const query = getMessagesQuerySchema.safeParse(req.query);

    if (!query.success) {
        throw new AppError("Invalid limit or cursor", 400);
    }

    const { limit, cursor } = query.data;
    const { messages, savedIds } = await getRoomMessagesService(
        roomId,
        req.userId!,
        limit,
        cursor,
    );

    return res.status(200).json({
        success: true,
        messages,
        savedIds,
        hasMore: messages.length === limit,
    });
}

export async function getUnreadCountController(req: Request, res: Response) {
    const roomId = await requireMembership(req);
    const unreadCount = await getUnreadCountService(roomId, req.userId!);

    return res.status(200).json({
        success: true,
        unreadCount,
    });
}
