import { z } from "zod";

export const searchMessagesQuerySchema = z.object({
    q: z.string().trim().min(1).max(100),
});

export const getMessagesQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(100).default(30),
    cursor: z.string().min(1).optional(),
});
