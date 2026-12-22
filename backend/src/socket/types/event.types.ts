export enum SocketEvent {
    //
    // Room
    //
    JOIN_ROOM = "JOIN_ROOM",
    ROOM_ADDED = "ROOM_ADDED",
    ROOM_MEMBER_ADDED = "ROOM_MEMBER_ADDED",
    ROOM_MEMBER_REMOVED = "ROOM_MEMBER_REMOVED",
    ROOM_UPDATED = "ROOM_UPDATED",
    ROOM_REMOVED = "ROOM_REMOVED",

    //
    // Messages
    //
    SEND_MESSAGE = "SEND_MESSAGE",
    MESSAGE_RECEIVED = "MESSAGE_RECEIVED",
    MESSAGE_DELIVERED = "MESSAGE_DELIVERED",
    EDIT_MESSAGE = "EDIT_MESSAGE",
    DELETE_MESSAGE = "DELETE_MESSAGE",
    MESSAGE_EDITED = "MESSAGE_EDITED",
    MESSAGE_DELETED = "MESSAGE_DELETED",
    TOGGLE_REACTION = "TOGGLE_REACTION",
    MESSAGE_REACTIONS_UPDATED = "MESSAGE_REACTIONS_UPDATED",
    ROOM_MESSAGE_SEEN = "ROOM_MESSAGE_SEEN",
    SAVE_MESSAGE = "SAVE_MESSAGE",
    HIDE_MESSAGE = "HIDE_MESSAGE",
    // Gone completely (from Saved messages, or hidden for this user)
    MESSAGE_REMOVED = "MESSAGE_REMOVED",
    //
    // Typing
    //
    START_TYPING = "START_TYPING",
    STOP_TYPING = "STOP_TYPING",
    USER_TYPING = "USER_TYPING",
    USER_STOPPED_TYPING = "USER_STOPPED_TYPING",

    //
    // Connection
    //
    ERROR = "ERROR",
    //
    // Presence
    //
    USER_ONLINE = "USER_ONLINE",
    USER_OFFLINE = "USER_OFFLINE",
    ONLINE_USERS = "ONLINE_USERS",
    // Client -> server: this tab is hidden/idle, or back in use
    PRESENCE_STATUS = "PRESENCE_STATUS",
    // Server -> clients: a user became away, or active again
    USER_STATUS = "USER_STATUS",
    USER_UPDATED = "USER_UPDATED",

    //
    // Living conversations
    //
    DRIFT_CREATED = "DRIFT_CREATED",
    DRIFT_UPDATED = "DRIFT_UPDATED",
    DRIFT_RETURNED = "DRIFT_RETURNED",
    RELIC_CREATED = "RELIC_CREATED",
    RELIC_UPDATED = "RELIC_UPDATED",
    // Client -> server: share or clear your signal in a room
    SET_SIGNAL = "SET_SIGNAL",
    ROOM_SIGNAL_UPDATED = "ROOM_SIGNAL_UPDATED",
    ROOM_PULSE_UPDATED = "ROOM_PULSE_UPDATED",

    //
    // Notifications
    //
    NEW_NOTIFICATION = "NEW_NOTIFICATION",

    //
    // Connection
    //
    RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED",
}

export interface SocketMessage<T = any> {
    event: SocketEvent;
    data: T;
}
