export interface AppNotification {
    id: string;
    type: "MESSAGE" | "ROOM_INVITE";
    title: string;
    content?: string | null;
    isRead: boolean;
    createdAt: string;
    metadata?: {
        roomId?: string;
        messageId?: string;
    } | null;
}
