import { api } from "@/lib/api/client";

export interface UserSummary {
    id: string;
    username: string;
    avatar?: string | null;
    lastSeen?: string | null;
}

export async function getUsers(): Promise<UserSummary[]> {
    const response = await api.get("/api/users");
    return response.data.users;
}
