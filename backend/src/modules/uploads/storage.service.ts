import fs from "fs/promises";
import cloudinary from "storage/cloud/cloudinary";
import { cloudinaryEnabled, env, publicApiUrl } from "@config/env";

const trustedPrefix = cloudinaryEnabled
    ? `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/`
    : `${publicApiUrl}/uploads/`;

//
// Did this URL come from our own upload endpoint?
//
export function isTrustedFileUrl(url: string) {
    return url.startsWith(trustedPrefix);
}

//
// Cloudinary when configured, otherwise keep the file on local disk
// (served from /uploads) so development works without an account
//
export async function storeFile(file: Express.Multer.File) {
    if (!cloudinaryEnabled) {
        return `${publicApiUrl}/uploads/${file.filename}`;
    }

    try {
        const result = await cloudinary.uploader.upload(file.path, {
            folder: file.mimetype.startsWith("image/")
                ? "orvexa/images"
                : "orvexa/files",
            resource_type: "auto",
            timeout: 60_000,
        });

        return result.secure_url;
    } finally {
        await fs.unlink(file.path).catch(() => { });
    }
}
