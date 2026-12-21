import { api } from "@/lib/api/client";
import { Message } from "@/types/message";

//
// Newest page first from the API; returned oldest first for display
//
export async function getMessages(
    roomId: string,
    cursor?: string,
): Promise<{ messages: Message[]; savedIds: string[]; hasMore: boolean }> {
    const response = await api.get(`/api/messages/${roomId}/messages`, {
        params: { limit: 30, cursor },
    });

    return {
        messages: response.data.messages.reverse(),
        savedIds: response.data.savedIds ?? [],
        hasMore: response.data.hasMore,
    };
}
