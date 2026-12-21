import { api } from "@/lib/api/client";
import type { User } from "@/store/auth.store";

export async function getCurrentUser(): Promise<User> {
    const response = await api.get("/api/auth/me");
    return response.data.user;
}
