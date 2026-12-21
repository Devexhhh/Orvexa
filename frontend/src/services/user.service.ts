import { api } from "@/lib/api/client";

export interface UserSummary {
    id: string;
    username: string;
    avatar?: string | null;
    lastSeen?: string | null;
}

export type PublicProfile = Pick<UserSummary, "id" | "username" | "avatar">;

export async function updateProfile(changes: {
    username?: string;
    avatar?: string | null;
}): Promise<PublicProfile> {
    const response = await api.patch("/api/users/me", changes);
    return response.data.user;
}

export async function getUsers(): Promise<UserSummary[]> {
    const response = await api.get("/api/users");
    return response.data.users;
}
