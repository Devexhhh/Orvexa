import { Router } from "express";
import { authenticate } from "@modules/auth/auth.middleware";
import {
    addMemberController,
    createDirectRoomController,
    createRoomController,
    getUserConversationsController,
    removeMemberController,
    renameRoomController,
} from "./room.controller";

const router = Router();

router.use(authenticate);

router.post("/", createRoomController);
router.post("/direct", createDirectRoomController);
router.get("/conversations", getUserConversationsController);

router.patch("/:roomId", renameRoomController);
router.post("/:roomId/add-member", addMemberController);
router.delete("/:roomId/members/:userId", removeMemberController);

export default router;
