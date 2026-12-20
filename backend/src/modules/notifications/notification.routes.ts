import { Router } from "express";
import { authenticate } from "@modules/auth/auth.middleware";
import {
    getNotificationsController,
    markAllNotificationsAsReadController,
    markNotificationAsReadController,
} from "./notification.controller";

const router = Router();

router.get(
    "/",
    authenticate,
    getNotificationsController,
);

router.patch(
    "/read-all",
    authenticate,
    markAllNotificationsAsReadController,
);

router.patch(
    "/:notificationId/read",
    authenticate,
    markNotificationAsReadController,
);

export default router;
