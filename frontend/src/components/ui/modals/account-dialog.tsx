"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { CameraIcon } from "@phosphor-icons/react";
import { apiErrorMessage } from "@/lib/api/client";
import { MAX_FILE_SIZE, uploadFile } from "@/services/upload.service";
import { updateProfile } from "@/services/user.service";
import { useAuthStore, User } from "@/store/auth.store";
import Avatar from "../avatar";
import { Button } from "../button";
import { Input } from "../input";
import Modal from "./modal";

interface AccountDialogProps {
    user: User;
    onClose: () => void;
}

export default function AccountDialog({ user, onClose }: AccountDialogProps) {
    const [username, setUsername] = useState(user.username);

    //
    // The photo as shown here; only uploaded on Save
    //
    const [photo, setPhoto] = useState<{ url: string | null; file?: File }>({
        url: user.avatar ?? null,
    });
    const [saving, setSaving] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);
    const previewUrls = useRef<string[]>([]);

    useEffect(() => {
        const urls = previewUrls.current;

        return () => urls.forEach((url) => URL.revokeObjectURL(url));
    }, []);

    const name = username.trim();
    const photoChanged = photo.url !== (user.avatar ?? null);
    const changed = name !== user.username || photoChanged;

    function handlePhoto(file?: File) {
        if (!file) {
            return;
        }

        if (!file.type.startsWith("image/") || file.size > MAX_FILE_SIZE) {
            toast.error("Choose an image up to 10 MB");
            return;
        }

        const url = URL.createObjectURL(file);

        previewUrls.current.push(url);
        setPhoto({ url, file });
    }

    async function handleSave(event: React.FormEvent) {
        event.preventDefault();
        setSaving(true);

        try {
            const avatar = photo.file
                ? (await uploadFile(photo.file)).fileUrl
                : photo.url;

            const profile = await updateProfile({
                username: name,
                ...(photoChanged ? { avatar } : {}),
            });

            useAuthStore.getState().updateUser(profile);
            toast.success("Account saved");
            onClose();
        } catch (error) {
            toast.error(apiErrorMessage(error, "Your account could not be saved"));
            setSaving(false);
        }
    }

    return (
        <Modal title="Account" onClose={() => !saving && onClose()}>
            <form onSubmit={handleSave}>
                <div className="flex items-center gap-5">
                    <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        aria-label="Choose a new photo"
                        className="group relative rounded-full"
                    >
                        <Avatar id={user.id} name={name || "?"} src={photo.url} size={84} />
                        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
                            <CameraIcon size={24} weight="fill" />
                        </span>
                    </button>
                    <div className="flex flex-col items-start gap-1">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => fileRef.current?.click()}
                        >
                            Change photo
                        </Button>
                        {photo.url && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setPhoto({ url: null })}
                            >
                                Remove photo
                            </Button>
                        )}
                    </div>
                    <input
                        ref={fileRef}
                        type="file"
                        hidden
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(event) => {
                            handlePhoto(event.target.files?.[0]);
                            event.target.value = "";
                        }}
                    />
                </div>

                <label htmlFor="account-name" className="mt-6 block text-sm font-medium">
                    Name
                </label>
                <Input
                    id="account-name"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    minLength={2}
                    maxLength={32}
                    required
                    className="mt-1.5"
                />

                <div className="mt-5 text-sm">
                    <div className="font-medium">Connected email</div>
                    <div className="mt-1 wrap-anywhere">{user.email}</div>
                    <p className="mt-1 text-muted-foreground">
                        From your Google account. Only you can see it.
                    </p>
                </div>

                <div className="mt-6 flex justify-end gap-2">
                    <Button variant="ghost" onClick={onClose} disabled={saving}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        loading={saving}
                        disabled={!changed || name.length < 2}
                    >
                        Save changes
                    </Button>
                </div>
            </form>
        </Modal>
    );
}
