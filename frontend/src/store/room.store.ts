import { create } from "zustand";
import { PublicProfile } from "@/services/user.service";
import {
    Conversation,
    ConversationMember,
    LastMessage,
} from "@/types/conversation";

const ACTIVE_ROOM_KEY = "activeRoomId";

interface RoomState {
    rooms: Conversation[];
    loaded: boolean;
    activeRoomId: string | null;

    setRooms: (rooms: Conversation[]) => void;
    upsertRoom: (room: Conversation) => void;
    removeRoom: (roomId: string) => void;
    openRoom: (roomId: string | null) => void;
    renameRoom: (roomId: string, name: string) => void;
    addMember: (roomId: string, member: ConversationMember) => void;
    removeMember: (
        roomId: string,
        userId: string,
        newOwnerId?: string | null,
    ) => void;
    updateProfile: (profile: PublicProfile, currentUserId?: string) => void;
    setMemberLastSeen: (userId: string, lastSeen: string) => void;
    setLastMessage: (roomId: string, message: LastMessage) => void;
    patchLastMessage: (
        roomId: string,
        messageId: string,
        patch: Partial<LastMessage>,
    ) => void;
    // After a message is removed, show the one before it in the preview
    replaceLastMessage: (
        roomId: string,
        removedId: string,
        previous: LastMessage | null,
    ) => void;
    incrementUnread: (roomId: string) => void;
    clearUnread: (roomId: string) => void;
    reset: () => void;
}

function sortRooms(rooms: Conversation[]) {
    return [...rooms].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
}

export const useRoomStore = create<RoomState>((set) => {
    const updateRoom = (
        roomId: string,
        update: (room: Conversation) => Conversation,
    ) =>
        set((state) => ({
            rooms: state.rooms.map((room) =>
                room.id === roomId ? update(room) : room,
            ),
        }));

    return {
        rooms: [],
        loaded: false,
        activeRoomId: null,

        //
        // The first load reopens the conversation that was open
        // before a page refresh
        //
        setRooms: (rooms) =>
            set((state) => {
                const wanted = state.loaded
                    ? state.activeRoomId
                    : (state.activeRoomId ?? sessionStorage.getItem(ACTIVE_ROOM_KEY));

                return {
                    rooms: sortRooms(rooms),
                    loaded: true,
                    activeRoomId: rooms.some((room) => room.id === wanted)
                        ? wanted
                        : null,
                };
            }),

        upsertRoom: (room) =>
            set((state) => ({
                rooms: sortRooms([
                    ...state.rooms.filter((existing) => existing.id !== room.id),
                    room,
                ]),
            })),

        removeRoom: (roomId) =>
            set((state) => ({
                rooms: state.rooms.filter((room) => room.id !== roomId),
                activeRoomId:
                    state.activeRoomId === roomId ? null : state.activeRoomId,
            })),

        openRoom: (roomId) => {
            if (roomId) {
                sessionStorage.setItem(ACTIVE_ROOM_KEY, roomId);
            } else {
                sessionStorage.removeItem(ACTIVE_ROOM_KEY);
            }

            set({ activeRoomId: roomId });
        },

        renameRoom: (roomId, name) =>
            updateRoom(roomId, (room) => ({ ...room, name })),

        addMember: (roomId, member) =>
            updateRoom(roomId, (room) =>
                room.members.some((existing) => existing.id === member.id)
                    ? room
                    : { ...room, members: [...room.members, member] },
            ),

        removeMember: (roomId, userId, newOwnerId) =>
            updateRoom(roomId, (room) => ({
                ...room,
                members: room.members
                    .filter((member) => member.id !== userId)
                    .map((member) =>
                        member.id === newOwnerId
                            ? { ...member, role: "OWNER" as const }
                            : member,
                    ),
            })),

        //
        // Someone changed their name or photo. A direct chat
        // is named after the other person, so it changes too.
        //
        updateProfile: (profile, currentUserId) =>
            set((state) => ({
                rooms: state.rooms.map((room) => {
                    if (!room.members.some((member) => member.id === profile.id)) {
                        return room;
                    }

                    const isOtherPerson =
                        room.isDirect && profile.id !== currentUserId;

                    return {
                        ...room,
                        name: isOtherPerson ? profile.username : room.name,
                        avatar: isOtherPerson ? profile.avatar : room.avatar,
                        members: room.members.map((member) =>
                            member.id === profile.id
                                ? { ...member, ...profile }
                                : member,
                        ),
                        lastMessage:
                            room.lastMessage?.sender.id === profile.id
                                ? { ...room.lastMessage, sender: profile }
                                : room.lastMessage,
                    };
                }),
            })),

        setMemberLastSeen: (userId, lastSeen) =>
            set((state) => ({
                rooms: state.rooms.map((room) =>
                    room.members.some((member) => member.id === userId)
                        ? {
                            ...room,
                            members: room.members.map((member) =>
                                member.id === userId ? { ...member, lastSeen } : member,
                            ),
                        }
                        : room,
                ),
            })),

        setLastMessage: (roomId, lastMessage) =>
            set((state) => ({
                rooms: sortRooms(
                    state.rooms.map((room) =>
                        room.id === roomId
                            ? { ...room, lastMessage, updatedAt: lastMessage.createdAt }
                            : room,
                    ),
                ),
            })),

        patchLastMessage: (roomId, messageId, patch) =>
            updateRoom(roomId, (room) =>
                room.lastMessage?.id === messageId
                    ? { ...room, lastMessage: { ...room.lastMessage, ...patch } }
                    : room,
            ),

        replaceLastMessage: (roomId, removedId, previous) =>
            updateRoom(roomId, (room) =>
                room.lastMessage?.id === removedId
                    ? { ...room, lastMessage: previous }
                    : room,
            ),

        incrementUnread: (roomId) =>
            updateRoom(roomId, (room) => ({
                ...room,
                unreadCount: room.unreadCount + 1,
            })),

        clearUnread: (roomId) =>
            updateRoom(roomId, (room) =>
                room.unreadCount === 0 ? room : { ...room, unreadCount: 0 },
            ),

        reset: () => set({ rooms: [], loaded: false, activeRoomId: null }),
    };
});

export function useSavedRoomId() {
    return useRoomStore((state) => state.rooms.find((room) => room.isSaved)?.id);
}

export function useActiveRoom() {
    return useRoomStore((state) =>
        state.rooms.find((room) => room.id === state.activeRoomId),
    );
}
