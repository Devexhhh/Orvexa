import { api } from "@/lib/api/client";
import { Conversation, ConversationMember } from "@/types/conversation";

export async function getConversations(): Promise<Conversation[]> {
    const response = await api.get("/api/rooms/conversations");
    return response.data.conversations;
}

export async function createRoom(name: string): Promise<Conversation> {
    const response = await api.post("/api/rooms", { name });
    return response.data.room;
}

export async function createDirectRoom(
    targetUserId: string,
): Promise<Conversation> {
    const response = await api.post("/api/rooms/direct", { targetUserId });
    return response.data.room;
}

export async function renameRoom(roomId: string, name: string) {
    await api.patch(`/api/rooms/${roomId}`, { name });
}

export async function addRoomMember(
    roomId: string,
    userId: string,
): Promise<ConversationMember> {
    const response = await api.post(`/api/rooms/${roomId}/add-member`, { userId });
    return response.data.member;
}

//
// Removing yourself means leaving
//
export async function removeRoomMember(roomId: string, userId: string) {
    await api.delete(`/api/rooms/${roomId}/members/${userId}`);
}
