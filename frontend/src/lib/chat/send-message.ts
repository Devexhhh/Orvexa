import { sendSocketEvent } from "@/lib/socket/socketClient";
import { useAuthStore } from "@/store/auth.store";
import { useMessageStore } from "@/store/message.store";
import { Message } from "@/types/message";
import { SocketEvent } from "@/types/socket";
import { timelineKey } from "@/lib/chat/timeline";

const SEND_TIMEOUT_MS = 10_000;

type NewMessage = Pick<Message, "roomId" | "type" | "content"> &
    Partial<Pick<Message, "fileUrl" | "fileName" | "fileSize" | "replyTo" | "driftId">>;

function transmit(message: Message) {
    const clientId = message.clientId!;

    const sent = sendSocketEvent({
        event: SocketEvent.SEND_MESSAGE,
        data: {
            clientId,
            roomId: message.roomId,
            type: message.type,
            content: message.content,
            fileUrl: message.fileUrl ?? undefined,
            fileName: message.fileName ?? undefined,
            fileSize: message.fileSize ?? undefined,
            replyToId: message.replyTo?.id,
            driftId: message.driftId ?? undefined,
        },
    });

    //
    // Once saved, the message is no longer pending and this does nothing
    //
    setTimeout(
        () => useMessageStore.getState().failPending(clientId),
        sent ? SEND_TIMEOUT_MS : 0,
    );
}

//
// Show the message right away, then send it
//
export function sendMessage(input: NewMessage) {
    const user = useAuthStore.getState().user;

    if (!user) {
        return;
    }

    const clientId = crypto.randomUUID();

    const message: Message = {
        ...input,
        id: clientId,
        clientId,
        senderId: user.id,
        sender: user,
        createdAt: new Date().toISOString(),
        reactions: [],
        readBy: [],
        pending: "sending",
    };

    useMessageStore.getState().addMessage(message);
    transmit(message);
}

export function retryMessage(message: Message) {
    useMessageStore
        .getState()
        .patchMessage(timelineKey(message.roomId, message.driftId), message.id, { pending: "sending" });

    transmit(message);
}
