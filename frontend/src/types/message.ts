export type MessageType = "TEXT" | "IMAGE" | "FILE";

export interface Reaction {
    emoji: string;
    userIds: string[];
}

export interface ReplyPreview {
    id: string;
    type: MessageType;
    content: string;
    isDeleted?: boolean;
    sender: {
        id: string;
        username: string;
    };
}

export interface Message {
    id: string;
    roomId: string;
    senderId: string;
    type: MessageType;
    content: string;
    createdAt: string;
    sender: {
        id: string;
        username: string;
        avatar?: string | null;
    };
    fileUrl?: string | null;
    fileName?: string | null;
    fileSize?: number | null;
    isEdited?: boolean;
    isDeleted?: boolean;
    replyTo?: ReplyPreview | null;

    // Set on a copy kept in Saved messages: the original's id
    savedFromId?: string | null;
    // Sent on from another conversation
    isForwarded?: boolean;

    // Written inside this Drift (not the main conversation)
    driftId?: string | null;
    // Brought back to the main conversation from a Drift
    returnedFrom?: {
        id: string;
        sender: { id: string; username: string };
        drift: { id: string; title: string } | null;
    } | null;
    // On a Drift message that was brought back: the copy's id
    returnedAs?: { id: string } | null;
    reactions: Reaction[];
    readBy: string[];

    //
    // Set while this client is still sending the message
    //
    clientId?: string;
    pending?: "sending" | "failed";
}
