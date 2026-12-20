"use client";

import { useEffect, useState } from "react";
import { getUsers, UserSummary } from "@/services/user.service";
import { usePresenceStore } from "@/store/presence.store";
import Avatar from "../avatar";
import { Button } from "../button";
import { Input } from "../input";
import Loader from "../loader";

interface UserPickerProps {
    actionLabel: string;
    excludeIds?: string[];
    emptyText: string;
    onPick: (user: UserSummary) => Promise<void>;
}

export default function UserPicker({
    actionLabel,
    excludeIds = [],
    emptyText,
    onPick,
}: UserPickerProps) {
    const [users, setUsers] = useState<UserSummary[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [query, setQuery] = useState("");
    const [busyId, setBusyId] = useState<string | null>(null);
    const onlineUsers = usePresenceStore((state) => state.onlineUsers);

    useEffect(() => {
        getUsers()
            .then(setUsers)
            .catch(() => setFailed(true));
    }, []);

    const candidates = (users || []).filter((user) => !excludeIds.includes(user.id));
    const matches = candidates.filter((user) =>
        user.username.toLowerCase().includes(query.trim().toLowerCase()),
    );

    async function pick(user: UserSummary) {
        setBusyId(user.id);
        await onPick(user);
        setBusyId(null);
    }

    let notice: string | null = null;

    if (failed) {
        notice = "People could not be loaded. Close this and try again.";
    } else if (users && candidates.length === 0) {
        notice = emptyText;
    } else if (users && matches.length === 0) {
        notice = `Nobody matches "${query.trim()}"`;
    }

    return (
        <div>
            <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search people"
                aria-label="Search people"
                autoFocus
            />

            {!users && !failed && (
                <div className="py-8">
                    <Loader label="Loading people" />
                </div>
            )}
            {notice && <p className="py-8 text-center text-sm text-muted-foreground">{notice}</p>}

            <ul className="mt-3 max-h-72 overflow-y-auto">
                {matches.map((user) => (
                    <li key={user.id} className="flex items-center gap-3 py-2 text-sm">
                        <Avatar
                            id={user.id}
                            name={user.username}
                            src={user.avatar}
                            online={onlineUsers.includes(user.id)}
                        />
                        <span className="min-w-0 flex-1 truncate">{user.username}</span>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => pick(user)}
                            loading={busyId === user.id}
                            disabled={busyId !== null}
                            aria-label={`${actionLabel} ${user.username}`}
                        >
                            {actionLabel}
                        </Button>
                    </li>
                ))}
            </ul>
        </div>
    );
}
