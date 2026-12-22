import express from "express";
import cors from "cors";
import helmet from "helmet";
import passport from "passport";
import "./modules/auth/passport";
import authRoutes from "./modules/auth/auth.routes";
import messageRoutes from "@modules/messages/message.routes";
import uploadRoutes from "@modules/uploads/upload.routes";
import roomRoutes from "@modules/rooms/room.routes";
import userRoutes from "@modules/users/user.route";
import notificationRoutes from "@modules/notifications/notification.routes";
import driftRoutes from "@modules/drifts/drift.routes";
import relicRoutes from "@modules/relics/relic.routes";
import livingRoutes from "@modules/replay/living.routes";
import { errorMiddleware } from "@shared/errors/errorMiddleware";
import { clientUrls } from "@config/env";
import { uploadsDir } from "@config/multer";

const app = express();

//
// Uploaded images are embedded by the frontend, which is another origin
//
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

app.use(
    cors({
        origin: clientUrls,
        credentials: true,
    }),
);

app.use(passport.initialize());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/auth", authRoutes);
app.use("/api/rooms/:roomId/drifts", driftRoutes);
app.use("/api/rooms/:roomId/relics", relicRoutes);
app.use("/api/rooms/:roomId", livingRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/users", userRoutes);

app.use(
    "/uploads",
    express.static(uploadsDir, { index: false }),
);

app.use("/api/notifications", notificationRoutes);

app.get("/", (_, res) => {
    res.status(200).json({
        success: true,
        message: "Orvexa backend running",
    });
});

app.get("/health", (_, res) => {
    res.json({
        status: "ok",
    });
});

app.use(errorMiddleware);

export default app;
