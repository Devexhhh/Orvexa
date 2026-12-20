//
// Allowed upload types and the extension each is stored with.
// The extension comes from here, never from the client's file name,
// so e.g. an .html file cannot be served back as a web page.
//
export const allowedMimeTypes: Record<string, string | undefined> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "application/pdf": ".pdf",
    "application/zip": ".zip",
    "application/x-zip-compressed": ".zip",
    "text/plain": ".txt",
};

export const MAX_FILE_SIZE = 10 * 1024 * 1024;
