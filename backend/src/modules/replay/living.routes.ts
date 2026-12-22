import { Request, Response, Router } from "express";
import { z } from "zod";
import { authenticate } from "@modules/auth/auth.middleware";
import { parseBody, requireRoomMember } from "@modules/drifts/drift.controller";
import { getPulseService } from "@modules/pulse/pulse.service";
import { getReplayService, renameChapterService } from "./replay.service";

// Mounted at /api/rooms/:roomId: the room's Pulse and Replay
const router = Router({ mergeParams: true });

router.use(authenticate);

router.get("/pulse", async (req: Request, res: Response) => {
    const roomId = await requireRoomMember(req);

    res.json({ success: true, pulse: await getPulseService(roomId) });
});

router.get("/replay", async (req: Request, res: Response) => {
    const roomId = await requireRoomMember(req);

    res.json({ success: true, replay: await getReplayService(roomId) });
});

const chapterSchema = z.object({ title: z.string().trim().max(60) });

router.put("/replay/chapters/:key", async (req: Request, res: Response) => {
    const roomId = await requireRoomMember(req);
    const { title } = parseBody(chapterSchema, req.body);

    await renameChapterService(roomId, String(req.params.key), title);

    res.json({ success: true });
});

export default router;
