import { api } from "@/lib/api/client";
import { Drift, Pulse, Relic, RelicType, Replay } from "@/types/living";
import { Message } from "@/types/message";

const room = (roomId: string) => `/api/rooms/${roomId}`;

//
// Drifts
//
export async function getDrifts(roomId: string): Promise<Drift[]> {
    return (await api.get(`${room(roomId)}/drifts`)).data.drifts;
}

export async function createDrift(roomId: string, originMessageId: string, title: string): Promise<Drift> {
    return (await api.post(`${room(roomId)}/drifts`, { originMessageId, title })).data.drift;
}

export async function updateDrift(
    roomId: string,
    driftId: string,
    changes: { title?: string; status?: Drift["status"] },
): Promise<Drift> {
    return (await api.patch(`${room(roomId)}/drifts/${driftId}`, changes)).data.drift;
}

export async function getDriftMessages(
    roomId: string,
    driftId: string,
    cursor?: string,
): Promise<{ messages: Message[]; hasMore: boolean }> {
    const response = await api.get(`${room(roomId)}/drifts/${driftId}/messages`, {
        params: { limit: 30, cursor },
    });

    return { messages: response.data.messages.reverse(), hasMore: response.data.hasMore };
}

export async function returnToSource(roomId: string, driftId: string, messageId: string) {
    await api.post(`${room(roomId)}/drifts/${driftId}/return`, { messageId });
}

//
// Relics
//
export async function getRelics(roomId: string): Promise<Relic[]> {
    return (await api.get(`${room(roomId)}/relics`)).data.relics;
}

export interface NewRelic {
    type: RelicType;
    title: string;
    note?: string;
    messageIds: string[];
    question?: string;
    options?: string[];
    date?: string;
    place?: string;
    tasks?: string[];
}

export async function createRelic(roomId: string, relic: NewRelic): Promise<Relic> {
    return (await api.post(`${room(roomId)}/relics`, relic)).data.relic;
}

//
// Every other change returns the updated Relic, which is also broadcast
//
async function relicAction(
    method: "post" | "patch" | "delete",
    roomId: string,
    path: string,
    body?: object,
): Promise<Relic> {
    const url = `${room(roomId)}/relics/${path}`;
    const response = method === "delete" ? await api.delete(url) : await api[method](url, body);

    return response.data.relic;
}

export const relicApi = {
    update: (roomId: string, relicId: string, changes: Partial<{ title: string; note: string | null; date: string | null; place: string | null; status: "ACTIVE" | "ARCHIVED" }>) =>
        relicAction("patch", roomId, relicId, changes),
    addItem: (roomId: string, relicId: string, messageId: string) =>
        relicAction("post", roomId, `${relicId}/items`, { messageId }),
    removeItem: (roomId: string, relicId: string, messageId: string) =>
        relicAction("delete", roomId, `${relicId}/items/${messageId}`),
    vote: (roomId: string, relicId: string, optionId: string | null) =>
        relicAction("post", roomId, `${relicId}/vote`, { optionId }),
    decide: (roomId: string, relicId: string, optionId: string) =>
        relicAction("post", roomId, `${relicId}/decide`, { optionId }),
    addTask: (roomId: string, relicId: string, label: string) =>
        relicAction("post", roomId, `${relicId}/tasks`, { label }),
    setTaskDone: (roomId: string, relicId: string, taskId: string, done: boolean) =>
        relicAction("patch", roomId, `${relicId}/tasks/${taskId}`, { done }),
    setJoined: (roomId: string, relicId: string, joined: boolean) =>
        relicAction("post", roomId, `${relicId}/join`, { joined }),
    complete: (roomId: string, relicId: string) =>
        relicAction("post", roomId, `${relicId}/complete`),
};

//
// Pulse and Replay
//
export async function getPulse(roomId: string): Promise<Pulse> {
    return (await api.get(`${room(roomId)}/pulse`)).data.pulse;
}

export async function getReplay(roomId: string): Promise<Replay> {
    return (await api.get(`${room(roomId)}/replay`)).data.replay;
}

export async function renameChapter(roomId: string, key: string, title: string) {
    await api.put(`${room(roomId)}/replay/chapters/${encodeURIComponent(key)}`, { title });
}
