import { z } from "zod";
import { MAX_MESSAGE_LENGTH } from "./message.schema";

//
// Exactly one emoji, including multi-part ones like flags and families
//
const SINGLE_EMOJI = new RegExp("^\\p{RGI_Emoji}$", "v");

const messageRef = {
    roomId: z.string().min(1),
    messageId: z.string().min(1),
};

export const editMessageSchema = z.object({
    ...messageRef,
    content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

export const deleteMessageSchema = z.object(messageRef);

export const toggleReactionSchema = z.object({
    ...messageRef,
    emoji: z.string().max(32).regex(SINGLE_EMOJI),
});

export const saveMessageSchema = z.object({
    ...messageRef,
    saved: z.boolean(),
});

export const hideMessageSchema = z.object(messageRef);
