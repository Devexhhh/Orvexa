import { ZodType } from "zod";
import { AppError } from "@shared/errors/AppError";

//
// Returns the validated payload, or throws an AppError
// that wsHandler reports back to the client
//
export function parseSocketEvent<T>(schema: ZodType<T>, data: unknown): T {
    const parsed = schema.safeParse(data);

    if (!parsed.success) {
        const issue = parsed.error.issues[0];

        throw new AppError(`Invalid ${issue.path.join(".") || "payload"}`, 400);
    }

    return parsed.data;
}
