import { api } from "@/lib/api/client";

export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export interface UploadedFile {
    fileUrl: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
}

export async function uploadFile(file: File): Promise<UploadedFile> {
    const formData = new FormData();
    formData.append("file", file);

    const response = await api.post("/api/uploads", formData);

    return response.data.file;
}
