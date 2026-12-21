import { prisma } from "@database/prisma";
import { UpdateProfileDTO } from "./user.schema";

//
// Accounts made by database/seed.ts for automated tests
//
export const TEST_EMAIL_DOMAIN = "@orvexa.test";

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

export async function updateProfile(userId: string, data: UpdateProfileDTO) {
    return prisma.user.update({
        where: {
            id: userId,
        },
        data,
        select: {
            id: true,
            username: true,
            avatar: true,
        },
    });
}

//
// People the user can talk to
//
export async function getAllUsers(currentUserId: string) {
    return prisma.user.findMany({
        where: {
            id: {
                not: currentUserId,
            },
            email: {
                not: {
                    endsWith: TEST_EMAIL_DOMAIN,
                },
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
