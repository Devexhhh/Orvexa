import { SocketPayload } from "@/types/socket";
import { useMessageStore } from "@/store/message.store";
import { useSocketStore } from "@/store/socket.store";
import { useTypingStore } from "@/store/typing.store";
import { handleSocketEvent } from "./handle-event";

let socket: WebSocket | null = null;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;

//
// Set when we close on purpose (logout / unmount),
// so onclose does not schedule a reconnect
//
let manuallyClosed = false;

const MAX_RECONNECT_DELAY = 10000;

//
// Anything still in flight is lost, and nobody will tell us
// when the people who were typing stop
//
function handleDisconnected() {
    useSocketStore.getState().setConnected(false);
    useMessageStore.getState().failPending();
    useTypingStore.getState().reset();
}

export function connectSocket(token: string) {
    if (
        socket &&
        (socket.readyState === WebSocket.OPEN ||
            socket.readyState === WebSocket.CONNECTING)
    ) {
        return socket;
    }

    if (!token) {
        console.error("Missing socket token");

        return null;
    }

    manuallyClosed = false;

    const ws = new WebSocket(`${process.env.NEXT_PUBLIC_WS_URL}?token=${token}`);
    socket = ws;

    ws.onopen = () => {
        reconnectAttempts = 0;
        useSocketStore.getState().setConnected(true);
    };

    ws.onmessage = (message) => {
        const { event, data } = JSON.parse(message.data);

        handleSocketEvent(event, data);
    };

    ws.onclose = (event) => {
        //
        // A newer socket already replaced this one
        //
        if (socket !== ws) {
            return;
        }

        socket = null;
        handleDisconnected();

        //
        // Avoid reconnecting closed-on-purpose
        // or unauthorized sockets
        //
        if (manuallyClosed || event.code === 1008) {
            return;
        }

        const delay = Math.min(1000 * 2 ** reconnectAttempts, MAX_RECONNECT_DELAY);
        reconnectAttempts += 1;

        reconnectTimeout = setTimeout(() => {
            connectSocket(token);
        }, delay);
    };

    return ws;
}

export function disconnectSocket() {
    manuallyClosed = true;

    if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
    }

    const current = socket;
    socket = null;
    current?.close();

    handleDisconnected();
}

//
// Returns false when there is no connection to send on
//
export function sendSocketEvent<T>(payload: SocketPayload<T>) {
    if (socket?.readyState !== WebSocket.OPEN) {
        return false;
    }

    socket.send(JSON.stringify(payload));

    return true;
}
