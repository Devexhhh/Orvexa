import { Router } from "express";
import { authenticate } from "@modules/auth/auth.middleware";
import { getAllUsersController, updateProfileController } from "./user.controller";

const router = Router();

router.get(
    "/",
    authenticate,
    getAllUsersController,
);

router.patch("/me", authenticate, updateProfileController);

//
// Adding members lives in the rooms module:
// POST /api/rooms/:roomId/add-member
//

export default router;
