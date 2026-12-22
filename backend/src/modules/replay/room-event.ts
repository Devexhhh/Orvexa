import { Prisma } from "@database/generated";
import { prisma } from "@database/prisma";

//
// Moments Replay is built from. Written in the same transaction as the
// change they describe, so a Drift or Relic never exists without its event.
//
export enum RoomEventType {
    DRIFT_CREATED = "DRIFT_CREATED",
    DRIFT_RETURNED = "DRIFT_RETURNED",
    DRIFT_SETTLED = "DRIFT_SETTLED",
    RELIC_CREATED = "RELIC_CREATED",
    RELIC_COMPLETED = "RELIC_COMPLETED",
    RELIC_EVOLVED = "RELIC_EVOLVED",
    DECISION_MADE = "DECISION_MADE",
}

export interface RoomEventInput {
    roomId: string;
    actorId: string | null;
    type: RoomEventType;
    entityId?: string;
    metadata?: Prisma.InputJsonValue;
}

export function recordRoomEvent(
    tx: Prisma.TransactionClient | typeof prisma,
    event: RoomEventInput,
) {
    return tx.roomEvent.create({ data: event });
}
