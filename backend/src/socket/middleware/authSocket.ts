import { IncomingMessage } from "http";
import { JwtPayload, verifyToken } from "@modules/auth/jwt";

//
// Returns null for a missing, invalid or expired token
//
export function authenticateSocket(req: IncomingMessage): JwtPayload | null {
    const url = new URL(req.url!, `http://${req.headers.host}`);
    const token = url.searchParams.get("token");

    if (!token) {
        return null;
    }

    try {
        return verifyToken(token);
    } catch {
        return null;
    }
}
