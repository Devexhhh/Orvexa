import { SocketEvent } from "../types/event.types";
import { EventHandler } from "../types/handler.types";
import { handleSendMessage } from "../handlers/message.handler";
import { handleJoinRoom } from "../handlers/room.handler";
import {
    handleStartTyping,
    handleStopTyping,
} from "../handlers/typing.handler";
import { handleEditMessage } from "../handlers/edit.handler";
import { handleDeleteMessage } from "../handlers/delete.handler";
import { handleToggleReaction } from "../handlers/reaction.handler";
import { handleRoomMessageSeen } from "../handlers/roomMessageSeen.handler";
import { handleHideMessage, handleSaveMessage } from "../handlers/saved.handler";
import { handlePresenceStatus } from "../handlers/status.handler";
import { handleSetSignal } from "../handlers/pulse.handler";

export const eventHandlers: Partial<Record<SocketEvent, EventHandler>> = {
    [SocketEvent.SEND_MESSAGE]: handleSendMessage,
    [SocketEvent.JOIN_ROOM]: handleJoinRoom,
    [SocketEvent.START_TYPING]: handleStartTyping,
    [SocketEvent.STOP_TYPING]: handleStopTyping,
    [SocketEvent.EDIT_MESSAGE]: handleEditMessage,
    [SocketEvent.DELETE_MESSAGE]: handleDeleteMessage,
    [SocketEvent.TOGGLE_REACTION]: handleToggleReaction,
    [SocketEvent.ROOM_MESSAGE_SEEN]: handleRoomMessageSeen,
    [SocketEvent.SAVE_MESSAGE]: handleSaveMessage,
    [SocketEvent.HIDE_MESSAGE]: handleHideMessage,
    [SocketEvent.PRESENCE_STATUS]: handlePresenceStatus,
    [SocketEvent.SET_SIGNAL]: handleSetSignal,
};
