//
// Messages are kept per timeline: a room's main conversation (keyed by
// the room id) or one of its Drifts
//
export function timelineKey(roomId: string, driftId?: string | null) {
    return driftId ? `drift:${driftId}` : roomId;
}
