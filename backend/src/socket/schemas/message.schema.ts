import { z } from "zod";
import { MessageType } from "@modules/messages/message.types";

export const MAX_MESSAGE_LENGTH = 4000;

export const sendMessageSchema = z.object({
    roomId: z.string().min(1),
    type: z.enum(MessageType),
    content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
    fileUrl: z.string().max(2000).optional(),
    fileName: z.string().max(255).optional(),
    fileSize: z.number().int().nonnegative().optional(),
    replyToId: z.string().min(1).optional(),
    // Written inside a Drift of this room
    driftId: z.string().min(1).optional(),
    // Forwards this message; its content is copied on the server
    forwardOfId: z.string().min(1).optional(),

    //
    // Chosen by the sender and echoed back, so their UI can match
    // the saved message to the one it already shows
    //
    clientId: z.string().max(64).optional(),
});
