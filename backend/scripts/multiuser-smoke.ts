/**
 * Multi-user group chat smoke test.
 *
 * Drives the real backend (REST + WebSocket) as two users and checks:
 *   1. A creates a group           5. B receives it instantly
 *   2. A adds B                    6. B replies, A receives it
 *   3. B gets ROOM_ADDED live      7. Both see the updated conversation
 *   4. A sends a message           8-10. B goes offline / comes back online
 *
 * Usage (backend + Postgres + Redis running):
 *   npx ts-node scripts/multiuser-smoke.ts [userAId] [userBId]
 *
 * Without ids, the first two users in the database are used.
 * The group it creates is deleted at the end.
 *
 * Multi-instance: point B at a second backend process to check
 * that room events and presence cross instances via Redis:
 *   SMOKE_API_URL_B=http://localhost:3001 npm run smoke:multiuser
 */
import "dotenv/config";
import jwt from "jsonwebtoken";
import WebSocket from "ws";
import { PrismaClient } from "../src/database/generated";

const API_URL = process.env.SMOKE_API_URL || `http://localhost:${process.env.PORT || 3000}`;
const WS_URL = process.env.SMOKE_WS_URL || API_URL.replace(/^http/, "ws") + "/ws";
const API_URL_B = process.env.SMOKE_API_URL_B || API_URL;
const WS_URL_B = process.env.SMOKE_WS_URL_B || API_URL_B.replace(/^http/, "ws") + "/ws";
const TIMEOUT_MS = 5000;

const prisma = new PrismaClient();

type Frame = { event: string; data: any };

class Client {
    private frames: Frame[] = [];
    private waiters: { match: (f: Frame) => boolean; resolve: (f: Frame) => void }[] = [];
    ws!: WebSocket;

    constructor(
        readonly name: string,
        readonly userId: string,
        readonly token: string,
        readonly apiUrl = API_URL,
        readonly wsUrl = WS_URL,
    ) { }

    connect() {
        return new Promise<void>((resolve, reject) => {
            this.frames = [];
            this.ws = new WebSocket(`${this.wsUrl}?token=${this.token}`);
            this.ws.on("open", () => resolve());
            this.ws.on("error", reject);
            this.ws.on("message", (raw) => {
                const frame = JSON.parse(raw.toString()) as Frame;
                const waiter = this.waiters.find((w) => w.match(frame));

                if (waiter) {
                    this.waiters = this.waiters.filter((w) => w !== waiter);
                    waiter.resolve(frame);
                } else {
                    this.frames.push(frame);
                }
            });
        });
    }

    close() {
        return new Promise<void>((resolve) => {
            this.ws.once("close", () => resolve());
            this.ws.close();
        });
    }

    send(event: string, data: unknown) {
        this.ws.send(JSON.stringify({ event, data }));
    }

    waitFor(event: string, predicate: (data: any) => boolean = () => true) {
        const match = (f: Frame) => f.event === event && predicate(f.data);
        const buffered = this.frames.find(match);

        if (buffered) {
            this.frames = this.frames.filter((f) => f !== buffered);
            return Promise.resolve(buffered.data);
        }

        return new Promise<any>((resolve, reject) => {
            const timer = setTimeout(
                () => reject(new Error(`${this.name} did not receive ${event} within ${TIMEOUT_MS}ms`)),
                TIMEOUT_MS,
            );

            this.waiters.push({
                match,
                resolve: (f) => {
                    clearTimeout(timer);
                    resolve(f.data);
                },
            });
        });
    }

    async upload(name: string, type: string, content: string) {
        const form = new FormData();
        form.append("file", new Blob([content], { type }), name);

        const response = await fetch(`${this.apiUrl}/api/uploads`, {
            method: "POST",
            headers: { Authorization: `Bearer ${this.token}` },
            body: form,
        });

        return { status: response.status, body: (await response.json()) as any };
    }

    async api(method: string, path: string, body?: unknown) {
        const response = await fetch(`${this.apiUrl}${path}`, {
            method,
            headers: {
                Authorization: `Bearer ${this.token}`,
                "Content-Type": "application/json",
            },
            body: body ? JSON.stringify(body) : undefined,
        });

        const text = await response.text();
        let parsed: any = text;

        try {
            parsed = JSON.parse(text);
        } catch {
            // Non-JSON (e.g. Express's HTML 404 page)
        }

        return { status: response.status, body: parsed };
    }
}

let step = 0;
function pass(message: string) {
    step += 1;
    console.log(`  ✔ ${step}. ${message}`);
}

function assert(condition: unknown, message: string): asserts condition {
    if (!condition) {
        throw new Error(`Assertion failed: ${message}`);
    }
}

async function main() {
    const secret = process.env.JWT_SECRET;
    assert(secret, "JWT_SECRET must be set");

    let [userAId, userBId] = process.argv.slice(2);

    if (!userAId || !userBId) {
        const users = await prisma.user.findMany({ take: 2, orderBy: { createdAt: "asc" } });
        assert(users.length === 2, "need at least two users in the database");
        [userAId, userBId] = users.map((u) => u.id);
    }

    const sign = (userId: string) => jwt.sign({ userId }, secret, { expiresIn: "10m" });
    const A = new Client("A", userAId, sign(userAId));
    const B = new Client("B", userBId, sign(userBId), API_URL_B, WS_URL_B);

    let roomId: string | undefined;

    console.log(`Smoke test: A=${userAId} on ${API_URL}, B=${userBId} on ${API_URL_B}`);

    try {
        //
        // The offline/online checks need B to have no other session
        // (e.g. a browser tab), or B correctly stays online
        //
        const probe = new Client("probe", A.userId, A.token);
        await probe.connect();
        const before = await probe.waitFor("ONLINE_USERS");
        await probe.close();
        assert(
            !before.userIds.includes(B.userId),
            "B is already online elsewhere (close their browser tabs first)",
        );

        await B.connect();
        await A.connect();
        await B.waitFor("USER_ONLINE", (d) => d.userId === A.userId);
        pass("both users connected; B saw A come online");

        A.send("PRESENCE_STATUS", { away: true });
        await B.waitFor("USER_STATUS", (d) => d.userId === A.userId && d.away === true);
        const second = new Client("A2", A.userId, A.token);
        await second.connect();
        const awaySnapshot = await second.waitFor("ONLINE_USERS");
        assert(!awaySnapshot.awayUserIds.includes(A.userId), "A has a tab in use but shows as away");
        await second.close();
        await B.waitFor("USER_STATUS", (d) => d.userId === A.userId && d.away === true);
        A.send("PRESENCE_STATUS", { away: false });
        await B.waitFor("USER_STATUS", (d) => d.userId === A.userId && d.away === false);
        pass("a user is away only while none of their tabs is in use");

        const created = await A.api("POST", "/api/rooms", {
            name: `Orvexa Developers (smoke ${Date.now()})`,
            isGroup: true,
        });
        assert(created.status === 201, `create room returned ${created.status}`);
        roomId = created.body.room.id;
        assert(created.body.room.members.length === 1, "new room should have 1 member");
        pass(`A created group ${created.body.room.name}`);

        const added = await A.api("POST", `/api/rooms/${roomId}/add-member`, { userId: B.userId });
        assert(added.status === 201, `add-member returned ${added.status}: ${JSON.stringify(added.body)}`);
        pass("A added B");

        const roomAdded = await B.waitFor("ROOM_ADDED", (d) => d.id === roomId);
        assert(roomAdded.members.length === 2, "B's conversation should list 2 members");
        await A.waitFor("ROOM_MEMBER_ADDED", (d) => d.roomId === roomId && d.member.id === B.userId);
        pass("B got the group live (ROOM_ADDED); A saw B join (ROOM_MEMBER_ADDED)");

        const duplicate = await A.api("POST", `/api/rooms/${roomId}/add-member`, { userId: B.userId });
        assert(duplicate.status === 409, `duplicate add should be 409, got ${duplicate.status}`);
        pass("adding B twice is rejected with 409");

        A.send("SEND_MESSAGE", { roomId, type: "TEXT", content: "hello from A" });
        await A.waitFor("MESSAGE_DELIVERED");
        const toB = await B.waitFor("MESSAGE_RECEIVED", (d) => d.roomId === roomId);
        assert(toB.content === "hello from A", "B received wrong content");
        pass("A sent a message; B received it instantly without opening the room");

        B.send("START_TYPING", { roomId });
        await A.waitFor("USER_TYPING", (d) => d.userId === B.userId);
        B.send("SEND_MESSAGE", { roomId, type: "TEXT", content: "hey A, B here" });
        const toA = await A.waitFor("MESSAGE_RECEIVED", (d) => d.senderId === B.userId);
        assert(toA.content === "hey A, B here", "A received wrong content");
        pass("B typed and replied; A saw typing and received the reply");

        B.send("ROOM_MESSAGE_SEEN", { roomId });
        await A.waitFor("ROOM_MESSAGE_SEEN", (d) => d.userId === B.userId);
        pass("B read the room; A got the read receipt");

        const [convA, convB] = await Promise.all([
            A.api("GET", "/api/rooms/conversations"),
            B.api("GET", "/api/rooms/conversations"),
        ]);
        const roomForA = convA.body.conversations.find((c: any) => c.id === roomId);
        const roomForB = convB.body.conversations.find((c: any) => c.id === roomId);
        assert(roomForA && roomForB, "room missing from a sidebar");
        assert(roomForA.lastMessage.content === "hey A, B here", "A's last message is stale");
        assert(roomForB.lastMessage.content === "hey A, B here", "B's last message is stale");
        assert(roomForA.unreadCount === 1, `A should have 1 unread, has ${roomForA.unreadCount}`);
        assert(roomForB.unreadCount === 0, `B should have 0 unread, has ${roomForB.unreadCount}`);
        pass("both sidebars show the latest message and correct unread counts");

        await B.close();
        const offline = await A.waitFor("USER_OFFLINE", (d) => d.userId === B.userId);
        assert(offline.lastSeen, "USER_OFFLINE should include lastSeen");
        pass(`B closed the connection; A saw B go offline (lastSeen ${offline.lastSeen})`);

        await B.connect();
        await A.waitFor("USER_ONLINE", (d) => d.userId === B.userId);
        const snapshot = await B.waitFor("ONLINE_USERS");
        assert(snapshot.userIds.includes(A.userId), "B's online snapshot should include A");
        pass("B reconnected; A saw B online and B got the online snapshot");

        //
        // Room subscription on connect is async; give it a moment
        //
        await new Promise((r) => setTimeout(r, 300));
        A.send("SEND_MESSAGE", { roomId, type: "TEXT", content: "welcome back" });
        await B.waitFor("MESSAGE_RECEIVED", (d) => d.content === "welcome back");
        pass("after reconnecting, B still receives group messages");

        //
        // Authorization
        //
        const outsider = new Client("C", "smoke-outsider", sign("smoke-outsider"));
        const selfJoin = await outsider.api("POST", `/api/rooms/${roomId}/join`);
        assert(selfJoin.status === 404, `self-join route should be gone, got ${selfJoin.status}`);
        const unread = await outsider.api("GET", `/api/messages/rooms/${roomId}/unread`);
        assert(unread.status === 403, `non-member unread count should be 403, got ${unread.status}`);
        const history = await outsider.api("GET", `/api/messages/${roomId}/messages`);
        assert(history.status === 403, `non-member history should be 403, got ${history.status}`);
        const addByOutsider = await outsider.api("POST", `/api/rooms/${roomId}/add-member`, {
            userId: "smoke-outsider",
        });
        assert(addByOutsider.status === 403, `non-member add should be 403, got ${addByOutsider.status}`);
        pass("non-members cannot join, read history/unread, or add members");

        //
        // Notifications are written after the message is delivered
        //
        await B.waitFor("NEW_NOTIFICATION", (d) => d.content === "welcome back");
        const notifications = await B.api("GET", "/api/notifications");
        assert(notifications.status === 200, `notifications returned ${notifications.status}`);
        const mine = notifications.body.notifications.find(
            (n: any) => n.metadata?.roomId === roomId,
        );
        assert(mine, "B should have a notification for A's message");
        const stolen = await A.api("PATCH", `/api/notifications/${mine.id}/read`);
        assert(stolen.status === 404, `A marking B's notification should be 404, got ${stolen.status}`);
        const own = await B.api("PATCH", `/api/notifications/${mine.id}/read`);
        assert(own.status === 200 && own.body.notification.isRead, "B could not mark own notification");
        pass("notifications load, and only their owner can mark them read");

        //
        // Replies, reactions, editing and deleting
        //
        const publicSender = (m: any) => Object.keys(m.sender).sort().join() === "avatar,id,username";
        assert(publicSender(toB), "sender must only contain public fields");

        A.send("SEND_MESSAGE", { roomId, type: "TEXT", content: "replying", replyToId: toA.id, clientId: "c-1" });
        const reply = await B.waitFor("MESSAGE_RECEIVED", (d) => d.content === "replying");
        assert(reply.replyTo?.id === toA.id && reply.clientId === "c-1", "reply or clientId missing");
        await B.waitFor("NEW_NOTIFICATION", (d) => d.metadata?.messageId === reply.id);
        pass("A replied to B's message; senders expose no private fields");

        const reactionsOn = (id: string) => (d: any) => d.messageId === id;
        B.send("TOGGLE_REACTION", { roomId, messageId: reply.id, emoji: "❤️" });
        const reacted = await A.waitFor("MESSAGE_REACTIONS_UPDATED", reactionsOn(reply.id));
        assert(reacted.reactions[0]?.userIds[0] === B.userId, "A did not see B's reaction");
        B.send("TOGGLE_REACTION", { roomId, messageId: reply.id, emoji: "❤️" });
        const unreacted = await A.waitFor("MESSAGE_REACTIONS_UPDATED", reactionsOn(reply.id));
        assert(unreacted.reactions.length === 0, "reaction was not removed");
        B.send("TOGGLE_REACTION", { roomId, messageId: reply.id, emoji: "<b>" });
        await B.waitFor("ERROR");
        pass("reactions toggle on and off; non-emoji is rejected");

        B.send("EDIT_MESSAGE", { roomId, messageId: reply.id, content: "hacked" });
        await B.waitFor("ERROR", (d) => /your own/.test(d.message));
        B.send("DELETE_MESSAGE", { roomId, messageId: reply.id });
        await B.waitFor("ERROR", (d) => /your own/.test(d.message));
        A.send("EDIT_MESSAGE", { roomId, messageId: reply.id, content: "edited reply" });
        await B.waitFor("MESSAGE_EDITED", (d) => d.messageId === reply.id && d.content === "edited reply");
        A.send("DELETE_MESSAGE", { roomId, messageId: reply.id });
        await B.waitFor("MESSAGE_DELETED", (d) => d.messageId === reply.id && d.roomId === roomId);
        const afterDelete = await B.api("GET", `/api/messages/${roomId}/messages?limit=1`);
        assert(afterDelete.body.messages[0].isDeleted, "message should be marked deleted");
        assert(!/edited reply/.test(JSON.stringify(afterDelete.body)), "deleted text must not be returned");
        const afterDeleteNotifications = await B.api("GET", "/api/notifications");
        assert(
            !afterDeleteNotifications.body.notifications.some((n: any) => n.metadata?.messageId === reply.id),
            "notification still quotes the deleted message",
        );
        pass("only the sender can edit or delete; deleted text is gone");

        //
        // Uploads
        //
        A.send("SEND_MESSAGE", { roomId, type: "IMAGE", content: "x", fileUrl: "https://evil.example/x.png" });
        await A.waitFor("ERROR", (d) => /attachment/.test(d.message));
        assert((await A.upload("page.html", "text/html", "<script>")).status === 415, "html upload should be 415");
        assert((await A.upload("big.txt", "text/plain", "x".repeat(10 * 1024 * 1024 + 1))).status === 413, "big upload should be 413");

        if (process.env.SMOKE_SKIP_UPLOAD) {
            console.log("  - skipped storing a file (SMOKE_SKIP_UPLOAD)");
        } else {
            const uploaded = await A.upload("notes.txt", "text/plain", "hello file");
            assert(uploaded.status === 200, `upload returned ${uploaded.status}`);
            const { fileUrl, fileName, fileSize } = uploaded.body.file;
            A.send("SEND_MESSAGE", { roomId, type: "FILE", content: fileName, fileUrl, fileName, fileSize });
            const file = await B.waitFor("MESSAGE_RECEIVED", (d) => d.type === "FILE");
            assert((await (await fetch(file.fileUrl)).text()) === "hello file", "B could not download the file");
        }
        pass("uploads are validated and foreign attachment links are rejected");

        //
        // Saved messages and profile
        //
        const savedRoomOf = async (client: typeof A) =>
            (await client.api("GET", "/api/rooms/conversations")).body.conversations.filter((c: any) => c.isSaved);
        const [savedA, savedB] = [await savedRoomOf(A), await savedRoomOf(B)];
        assert(savedA.length === 1 && savedB.length === 1, "everyone needs exactly one saved room");
        assert(savedA[0].id !== savedB[0].id && savedA[0].members.length === 1, "saved rooms must be private");
        assert((await B.api("GET", `/api/messages/${savedA[0].id}/messages`)).status === 403, "B can read A's saved messages");
        A.send("SEND_MESSAGE", { roomId: savedA[0].id, type: "TEXT", content: "note to self", clientId: "s-1" });
        const note = await A.waitFor("MESSAGE_RECEIVED", (d) => d.clientId === "s-1");
        assert((await A.api("POST", `/api/rooms/${savedA[0].id}/add-member`, { userId: B.userId })).status === 400, "saved room accepted a member");
        A.send("DELETE_MESSAGE", { roomId: savedA[0].id, messageId: note.id });
        await A.waitFor("MESSAGE_REMOVED", (d) => d.messageId === note.id);
        assert((await prisma.message.count({ where: { id: note.id } })) === 0, "deleted note left a row behind");
        pass("saved messages are private to each user");

        A.send("SEND_MESSAGE", { roomId, type: "TEXT", content: "keep this", clientId: "k-1" });
        const keep = await A.waitFor("MESSAGE_RECEIVED", (d) => d.clientId === "k-1");
        await B.waitFor("MESSAGE_RECEIVED", (d) => d.id === keep.id);
        B.send("SAVE_MESSAGE", { roomId, messageId: keep.id, saved: true });
        B.send("SAVE_MESSAGE", { roomId, messageId: keep.id, saved: true });
        const copy = await B.waitFor("MESSAGE_RECEIVED", (d) => d.savedFromId === keep.id);
        await new Promise((resolve) => setTimeout(resolve, 400));
        assert((await prisma.message.count({ where: { savedFromId: keep.id } })) === 1, "saving twice made two copies");
        assert(copy.roomId === savedB[0].id && copy.content === "keep this", "the copy went to the wrong place");
        assert((await B.api("GET", `/api/messages/${roomId}/messages`)).body.savedIds.includes(keep.id), "bookmark state not returned");
        assert(!(await A.api("GET", `/api/messages/${roomId}/messages`)).body.savedIds.includes(keep.id), "A sees B's bookmark");
        B.send("SAVE_MESSAGE", { roomId, messageId: keep.id, saved: false });
        await B.waitFor("MESSAGE_REMOVED", (d) => d.messageId === copy.id && d.savedFromId === keep.id);
        assert((await prisma.message.count({ where: { savedFromId: keep.id } })) === 0, "unsaving left the copy");
        pass("a message is saved once, and tapping again removes it");

        const search = async (client: typeof A, q: string) =>
            await client.api("GET", `/api/messages/${roomId}/search?q=${encodeURIComponent(q)}`);
        assert((await search(B, "KEEP TH")).body.matches.some((m: any) => m.id === keep.id), "search missed a message");
        assert((await search(B, " ")).status === 400, "empty search accepted");
        assert((await search(B, "no such words here")).body.matches.length === 0, "search found a message that is not there");

        B.send("HIDE_MESSAGE", { roomId, messageId: keep.id });
        await B.waitFor("ERROR", (d) => /Only deleted/.test(d.message));
        A.send("DELETE_MESSAGE", { roomId, messageId: keep.id });
        await B.waitFor("MESSAGE_DELETED", (d) => d.messageId === keep.id);
        B.send("HIDE_MESSAGE", { roomId, messageId: keep.id });
        await B.waitFor("MESSAGE_REMOVED", (d) => d.messageId === keep.id);
        const idsFor = async (client: typeof A) =>
            (await client.api("GET", `/api/messages/${roomId}/messages`)).body.messages.map((m: any) => m.id);
        assert(!(await idsFor(B)).includes(keep.id), "hidden message still listed for B");
        assert((await idsFor(A)).includes(keep.id), "hiding removed the message for A too");
        assert(!(await search(A, "keep this")).body.matches.some((m: any) => m.id === keep.id), "search finds deleted messages");
        pass("search finds text across the chat, ignoring case, but not deleted messages");
        pass("a deleted message can be removed for one person only");

        const { username, avatar } = (await A.api("GET", "/api/auth/me")).body.user;
        assert((await A.api("PATCH", "/api/users/me", { username: " " })).status === 400, "blank name accepted");
        assert((await A.api("PATCH", "/api/users/me", { avatar: "https://evil.example/x.png" })).status === 400, "foreign avatar accepted");
        assert((await A.api("PATCH", "/api/users/me", { username: "Renamed A" })).status === 200, "could not change name");
        const renamed = await B.waitFor("USER_UPDATED", (d) => d.id === A.userId);
        await A.api("PATCH", "/api/users/me", { username });
        assert(renamed.username === "Renamed A" && renamed.avatar === avatar && !renamed.email, "B got the wrong profile");
        pass("profile changes reach others live; invalid ones are rejected");

        // A forward carries the original's words, whatever the client sends
        A.send("SEND_MESSAGE", { roomId, type: "TEXT", content: "not what it said", forwardOfId: toA.id, clientId: "f-1" });
        const forwarded = await B.waitFor("MESSAGE_RECEIVED", (d) => d.clientId === "f-1");
        assert(forwarded.isForwarded && forwarded.content === toA.content && !forwarded.replyToId, "forward did not copy the original");
        A.send("SEND_MESSAGE", { roomId, type: "TEXT", content: "x", forwardOfId: "no-such-message" });
        await A.waitFor("ERROR", (d) => /not found/i.test(d.message));
        pass("forwarding copies the original message and is marked as forwarded");

        //
        // Drifts: a side conversation that leaves the main timeline alone
        //
        const living = `/api/rooms/${roomId}`;
        const started = await A.api("POST", `${living}/drifts`, { originMessageId: toA.id, title: "Side topic" });
        assert(started.status === 201, `could not start a Drift (${started.status})`);
        const driftId = started.body.drift.id;
        await B.waitFor("DRIFT_CREATED", (d) => d.id === driftId);
        B.send("SEND_MESSAGE", { roomId, driftId, type: "TEXT", content: "only in the drift" });
        const inDrift = await A.waitFor("MESSAGE_RECEIVED", (d) => d.driftId === driftId);
        const mainIds = (await A.api("GET", `/api/messages/${roomId}/messages`)).body.messages.map((m: any) => m.id);
        assert(!mainIds.includes(inDrift.id), "a Drift message leaked into the main timeline");
        const driftIds = (await B.api("GET", `${living}/drifts/${driftId}/messages`)).body.messages.map((m: any) => m.id);
        assert(driftIds.includes(inDrift.id), "the Drift does not list its own message");
        B.send("SEND_MESSAGE", { roomId, driftId, replyToId: toA.id, type: "TEXT", content: "crossing over" });
        await B.waitFor("ERROR", (d) => /same conversation/.test(d.message));
        pass("a Drift keeps its own timeline, and replies cannot cross into it");

        const back = await B.api("POST", `${living}/drifts/${driftId}/return`, { messageId: inDrift.id });
        assert(back.status === 201 && back.body.message.returnedFromId === inDrift.id, "return to source failed");
        await A.waitFor("DRIFT_RETURNED", (d) => d.sourceId === inDrift.id);
        assert((await B.api("POST", `${living}/drifts/${driftId}/return`, { messageId: inDrift.id })).status === 409, "a message came back twice");
        assert((await A.api("PATCH", `${living}/drifts/${driftId}`, { status: "SETTLED" })).status === 200, "creator could not settle");
        B.send("SEND_MESSAGE", { roomId, driftId, type: "TEXT", content: "too late" });
        await B.waitFor("ERROR", (d) => /settled/i.test(d.message));
        pass("a Drift message returns to the main room once; a settled Drift takes no more");

        //
        // Relics: decisions, plans that become memories
        //
        const decision = await B.api("POST", `${living}/relics`, {
            type: "DECISION",
            title: "Pick one",
            question: "Which?",
            options: ["Left", "Right"],
            messageIds: [toA.id],
        });
        assert(decision.status === 201, `could not make a Decision (${decision.status})`);
        const relicId = decision.body.relic.id;
        const [left] = decision.body.relic.metadata.options;
        await A.waitFor("RELIC_CREATED", (d) => d.id === relicId);
        assert((await A.api("POST", `${living}/relics`, { type: "DECISION", title: "x", options: ["only"] })).status === 400, "one-option decision accepted");
        await A.api("POST", `${living}/relics/${relicId}/vote`, { optionId: left.id });
        const decided = await A.api("POST", `${living}/relics/${relicId}/decide`, { optionId: left.id });
        assert(decided.status === 200 && decided.body.relic.status === "COMPLETED", "decision was not confirmed");
        assert((await B.api("POST", `${living}/relics/${relicId}/vote`, { optionId: left.id })).status >= 400, "voted after the decision");
        assert((await A.api("POST", `${living}/relics/${relicId}/items`, { messageId: toA.id })).status === 409, "same message added twice");
        pass("a Decision collects votes, closes once confirmed, and holds each message once");

        const plan = (await A.api("POST", `${living}/relics`, { type: "PLAN", title: "Trip", place: "Hills", tasks: ["Book"] })).body.relic;
        const taskId = plan.metadata.tasks[0].id;
        await B.api("POST", `${living}/relics/${plan.id}/join`, { joined: true });
        await B.api("PATCH", `${living}/relics/${plan.id}/tasks/${taskId}`, { done: true });
        const memory = (await A.api("POST", `${living}/relics/${plan.id}/complete`)).body.relic;
        assert(memory.type === "MEMORY" && memory.metadata.fromPlan && memory.metadata.participantIds.includes(B.userId), "the plan did not become a Memory");
        pass("a Plan gathers people and tasks, then becomes a Memory");

        //
        // Pulse and Replay
        //
        B.send("SET_SIGNAL", { roomId, signal: "ENERGIZED" });
        await A.waitFor("ROOM_SIGNAL_UPDATED", (d) => d.userId === B.userId && d.signal === "ENERGIZED");
        const pulse = (await A.api("GET", `${living}/pulse`)).body.pulse;
        assert(pulse.signals.some((s: any) => s.userId === B.userId), "the signal was not kept");
        B.send("SET_SIGNAL", { roomId, signal: null });
        await A.waitFor("ROOM_SIGNAL_UPDATED", (d) => d.userId === B.userId && d.signal === null);
        pass("members share a short-lived signal with the room");

        const replay = (await B.api("GET", `${living}/replay`)).body.replay;
        const kinds = replay.chapters.flatMap((c: any) => c.moments.map((m: any) => m.type));
        for (const kind of ["DRIFT_CREATED", "DRIFT_RETURNED", "DECISION_MADE", "RELIC_EVOLVED"]) {
            assert(kinds.includes(kind), `Replay is missing ${kind}`);
        }
        const chapterKey = replay.chapters[0].key;
        await A.api("PUT", `${living}/replay/chapters/${encodeURIComponent(chapterKey)}`, { title: "Our start" });
        assert((await B.api("GET", `${living}/replay`)).body.replay.chapters[0].title === "Our start", "chapter rename was not shared");
        pass("Replay tells the room's story, and anyone can rename a chapter");

        //
        // Group management
        //
        assert((await B.api("PATCH", `/api/rooms/${roomId}`, { name: "nope" })).status === 403, "member renamed room");
        assert((await B.api("DELETE", `/api/rooms/${roomId}/members/${A.userId}`)).status === 403, "member removed owner");
        assert((await A.api("PATCH", `/api/rooms/${roomId}`, { name: "Renamed" })).status === 200, "owner could not rename");
        await B.waitFor("ROOM_UPDATED", (d) => d.name === "Renamed");
        assert((await A.api("DELETE", `/api/rooms/${roomId}/members/${B.userId}`)).status === 200, "owner could not remove B");
        await B.waitFor("ROOM_REMOVED", (d) => d.roomId === roomId);
        await A.waitFor("ROOM_MEMBER_REMOVED", (d) => d.userId === B.userId);
        B.send("START_TYPING", { roomId });
        await B.waitFor("ERROR", (d) => /not a member/.test(d.message));
        assert((await B.api("GET", `/api/messages/${roomId}/messages`)).status === 403, "removed member can still read");
        assert((await B.api("GET", `/api/messages/${roomId}/search?q=a`)).status === 403, "removed member can still search");
        pass("owner can rename and remove; a removed member loses access at once");

        await A.api("POST", `/api/rooms/${roomId}/add-member`, { userId: B.userId });
        await B.waitFor("ROOM_ADDED", (d) => d.id === roomId);
        assert((await A.api("DELETE", `/api/rooms/${roomId}/members/${A.userId}`)).status === 200, "owner could not leave");
        await B.waitFor("ROOM_MEMBER_REMOVED", (d) => d.userId === A.userId && d.newOwnerId === B.userId);
        assert((await B.api("DELETE", `/api/rooms/${roomId}/members/${B.userId}`)).status === 200, "B could not leave");
        assert((await prisma.room.count({ where: { id: roomId } })) === 0, "empty room should be deleted");
        pass("ownership passes on when the owner leaves; an empty group is deleted");

        console.log(`\nAll ${step} checks passed.`);
    } finally {
        A.ws?.readyState === WebSocket.OPEN && (await A.close());
        B.ws?.readyState === WebSocket.OPEN && (await B.close());

        if (roomId) {
            await prisma.messageRead.deleteMany({ where: { message: { roomId } } });
            await prisma.message.deleteMany({ where: { roomId } });
            await prisma.notification.deleteMany({
                where: { metadata: { path: ["roomId"], equals: roomId } },
            });
            await prisma.roomMember.deleteMany({ where: { roomId } });
            await prisma.room.deleteMany({ where: { id: roomId } });
            console.log("Cleaned up test room.");
        }

        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(`\n✘ ${error.message}`);
    process.exitCode = 1;
});
