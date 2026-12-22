import { Router } from "express";
import { authenticate } from "@modules/auth/auth.middleware";
import {
    createDriftController,
    getDriftMessagesController,
    listDriftsController,
    returnToSourceController,
    updateDriftController,
} from "./drift.controller";

// Mounted at /api/rooms/:roomId/drifts
const router = Router({ mergeParams: true });

router.use(authenticate);

router.get("/", listDriftsController);
router.post("/", createDriftController);
router.patch("/:driftId", updateDriftController);
router.get("/:driftId/messages", getDriftMessagesController);
router.post("/:driftId/return", returnToSourceController);

export default router;
