import { WebSocket } from "ws";

export interface CustomWebSocket extends WebSocket {
    isAlive?: boolean;
    userId?: string;

    // The tab is hidden or its user has been idle for a while
    away?: boolean;
}
