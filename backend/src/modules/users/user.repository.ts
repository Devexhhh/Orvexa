import { prisma } from "@database/prisma";

export async function updateLastSeen(userId: string, lastSeen: Date) {
    return prisma.user.updateMany({
        where: {
            id: userId,
        },
        data: {
            lastSeen,
        },
    });
}

export async function getAllUsers(currentUserId: string) {
    return prisma.user.findMany({
        where: {
            id: {
                not: currentUserId,
            },
        },

        select: {
            id: true,
            username: true,
            avatar: true,
            lastSeen: true,
        },

        orderBy: {
            username: "asc",
        },
    });
}