import { z } from "zod";

//
// Validated once at startup, so a missing variable fails with a
// clear message instead of surfacing later as a confusing error.
//
const envSchema = z.object({
    PORT: z.coerce.number().int().positive().default(3000),
    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),
    JWT_SECRET: z.string().min(1),

    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    // Defaults to this API's public address + /api/auth/google/callback
    GOOGLE_CALLBACK_URL: z.string().optional(),

    //
    // Frontend origins allowed to call the API (CORS), comma-separated.
    // The first one is where OAuth redirects back to.
    //
    CLIENT_URLS: z.string().min(1).default("http://localhost:3001"),

    //
    // Public address of this API, used in links to locally stored uploads.
    // On Render it defaults to the address Render gives the service.
    //
    PUBLIC_API_URL: z.string().optional(),
    RENDER_EXTERNAL_URL: z.string().optional(),

    //
    // Optional: without these, uploads are stored on local disk
    //
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    const names = parsed.error.issues
        .map((issue) => issue.path.join("."))
        .join(", ");

    throw new Error(`Missing or invalid environment variables: ${names}`);
}

export const env = parsed.data;

const trimSlash = (url: string) => url.trim().replace(/\/+$/, "");

export const clientUrls = env.CLIENT_URLS.split(",").map(trimSlash).filter(Boolean);
export const primaryClientUrl = clientUrls[0];
export const publicApiUrl = trimSlash(
    env.PUBLIC_API_URL || env.RENDER_EXTERNAL_URL || `http://localhost:${env.PORT}`,
);
export const googleCallbackUrl =
    env.GOOGLE_CALLBACK_URL || `${publicApiUrl}/api/auth/google/callback`;
export const cloudinaryEnabled = Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET,
);
