import { Router } from "express";
import { authenticate } from "@modules/auth/auth.middleware";
import {
    addItemController,
    addTaskController,
    completeRelicController,
    createRelicController,
    decideController,
    listRelicsController,
    removeItemController,
    setJoinedController,
    setTaskDoneController,
    updateRelicController,
    voteController,
} from "./relic.controller";

// Mounted at /api/rooms/:roomId/relics
const router = Router({ mergeParams: true });

router.use(authenticate);

router.get("/", listRelicsController);
router.post("/", createRelicController);
router.patch("/:relicId", updateRelicController);
router.post("/:relicId/items", addItemController);
router.delete("/:relicId/items/:messageId", removeItemController);
router.post("/:relicId/vote", voteController);
router.post("/:relicId/decide", decideController);
router.post("/:relicId/tasks", addTaskController);
router.patch("/:relicId/tasks/:taskId", setTaskDoneController);
router.post("/:relicId/join", setJoinedController);
router.post("/:relicId/complete", completeRelicController);

export default router;
