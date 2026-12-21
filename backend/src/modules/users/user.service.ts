import { AppError } from "@shared/errors/AppError";
import { isTrustedFileUrl } from "@modules/uploads/storage.service";
import { getAllUsers, updateLastSeen, updateProfile } from "./user.repository";
import { UpdateProfileDTO } from "./user.schema";

export async function updateLastSeenService(
    userId: string,
    lastSeen = new Date(),
) {
    return updateLastSeen(userId, lastSeen);
}

export async function getAllUsersService(currentUserId: string) {
    return getAllUsers(currentUserId);
}

export async function updateProfileService(
    userId: string,
    data: UpdateProfileDTO,
) {
    if (data.avatar && !isTrustedFileUrl(data.avatar)) {
        throw new AppError("Upload the photo first", 400);
    }

    return updateProfile(userId, data);
}
