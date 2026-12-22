import { Prisma } from "@database/generated";

export enum MessageType {
    TEXT = "TEXT",
    IMAGE = "IMAGE",
    FILE = "FILE",
}

export interface PersistMessageDTO {
    roomId: string;
    senderId: string;
    type: MessageType;
    content: string;
    fileUrl?: string;
    fileName?: string;
    fileSize?: number;
    replyToId?: string;
    savedFromId?: string;
    driftId?: string;
    returnedFromId?: string;
    isForwarded?: boolean;
}

//
// Only public sender fields: messages go to every room member
//
export const messageInclude = {
    sender: {
        select: {
            id: true,
            username: true,
            avatar: true,
        },
    },
    reactions: {
        select: {
            emoji: true,
            userId: true,
        },
        orderBy: {
            createdAt: "asc",
        },
    },
    reads: {
        select: {
            userId: true,
        },
    },
    replyTo: {
        select: {
            id: true,
            type: true,
            content: true,
            isDeleted: true,
            sender: {
                select: {
                    id: true,
                    username: true,
                },
            },
        },
    },
    // A message brought back from a Drift: where it came from
    returnedFrom: {
        select: {
            id: true,
            sender: {
                select: {
                    id: true,
                    username: true,
                },
            },
            drift: {
                select: {
                    id: true,
                    title: true,
                },
            },
        },
    },
    // On a Drift message: its copy in the main conversation, once returned
    returnedAs: {
        select: {
            id: true,
        },
    },
} satisfies Prisma.MessageInclude;

export type MessageWithRelations = Prisma.MessageGetPayload<{
    include: typeof messageInclude;
}>;

export interface ReactionSummary {
    emoji: string;
    userIds: string[];
}

export function groupReactions(
    reactions: { emoji: string; userId: string }[],
): ReactionSummary[] {
    const byEmoji = new Map<string, string[]>();

    for (const { emoji, userId } of reactions) {
        byEmoji.set(emoji, [...(byEmoji.get(emoji) || []), userId]);
    }

    return Array.from(byEmoji, ([emoji, userIds]) => ({ emoji, userIds }));
}

//
// The message shape sent over REST and WebSocket
//
export function toMessageResponse(message: MessageWithRelations) {
    const { reactions, reads, ...rest } = message;

    return {
        ...rest,
        reactions: groupReactions(reactions),
        readBy: reads.map((read) => read.userId),
    };
}

export type MessageResponse = ReturnType<typeof toMessageResponse>;
