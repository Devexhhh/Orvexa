import { getUserRoomIds } from "@modules/rooms/room.repository";
import { SocketEvent } from "../types/event.types";
import { broadcastMessage } from "../utils/broadcast";

interface PublicProfile {
    id: string;
    username: string;
    avatar: string | null;
}

//
// Everyone who shares a room sees the new name and photo. The user's own
// tabs get it too, since they are members of the same rooms.
//
export async function notifyUserUpdated(user: PublicProfile) {
    const roomIds = await getUserRoomIds(user.id);

    await Promise.all(
        roomIds.map((roomId) =>
            broadcastMessage(roomId, SocketEvent.USER_UPDATED, user),
        ),
    );
}
