import { ReplyPreview } from "./message";

export interface ConversationMember {
    id: string;
    username: string;
    avatar?: string | null;
    lastSeen?: string | null;
    role: "OWNER" | "MEMBER";
}

export type LastMessage = ReplyPreview & { createdAt: string };

export interface Conversation {
    id: string;
    name: string;
    avatar?: string | null;
    isDirect: boolean;
    isGroup: boolean;

    //
    // The user's private "Saved messages" room
    //
    isSaved: boolean;
    unreadCount: number;
    updatedAt: string;
    lastMessage?: LastMessage | null;
    members: ConversationMember[];
}
