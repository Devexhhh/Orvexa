import { api } from "@/lib/api/client";
import { AppNotification } from "@/types/notification";

export async function getNotifications(): Promise<AppNotification[]> {
    const response = await api.get("/api/notifications");
    return response.data.notifications;
}

export async function markNotificationRead(id: string) {
    await api.patch(`/api/notifications/${id}/read`);
}

export async function markAllNotificationsRead() {
    await api.patch("/api/notifications/read-all");
}
