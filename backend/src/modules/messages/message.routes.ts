import { Router } from "express";

import {
    getRoomMessagesController,
    getUnreadCountController,
    searchRoomMessagesController,
} from "./message.controller";

import { authenticate } from "@modules/auth/auth.middleware";

const router = Router();

router.get(
    "/:roomId/messages",
    authenticate,
    getRoomMessagesController,
);

router.get(
    "/:roomId/search",
    authenticate,
    searchRoomMessagesController,
);

router.get(
    "/rooms/:roomId/unread",
    authenticate,
    getUnreadCountController,
);

export default router;
