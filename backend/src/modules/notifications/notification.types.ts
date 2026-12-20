export enum NotificationType {
    MESSAGE = "MESSAGE",
    ROOM_INVITE = "ROOM_INVITE",
}

export interface CreateNotificationDTO {
    userId: string;
    type: NotificationType;
    title: string;
    content?: string;
    metadata: {
        roomId: string;
        messageId?: string;
    };
}
