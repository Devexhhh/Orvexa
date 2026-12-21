import { z } from "zod";

export const updateProfileSchema = z
    .object({
        username: z.string().trim().min(2).max(32),

        //
        // null removes the photo
        //
        avatar: z.string().url().nullable(),
    })
    .partial();

export type UpdateProfileDTO = z.infer<typeof updateProfileSchema>;
