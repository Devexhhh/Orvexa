"use client";

import { useState } from "react";
import {
    BookmarkSimpleIcon,
    BookOpenTextIcon,
    ChatsCircleIcon,
    PaletteIcon,
    SignOutIcon,
    UserCircleIcon,
} from "@phosphor-icons/react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useAuthStore } from "@/store/auth.store";
import { useActiveRoom, useRoomStore, useSavedRoomId } from "@/store/room.store";
import { useSocketStore } from "@/store/socket.store";
import { AnimatedThemeToggler } from "../animated-theme-toggler";
import AccentSwatches from "../accent-swatches";
import Avatar from "../avatar";
import { DotmSquare3 } from "../dotm-square-3";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "../menu";
import AccountDialog from "../modals/account-dialog";
import ConfirmDialog from "../modals/confirm-dialog";
import GuideDialog, { markGuideSeen, useGuideSeen } from "../guide/guide-dialog";
import NotificationBell from "./notification-bell";
import RailButton, { railButtonClass } from "./rail-button";

//
// A column on the left; on phones a bar at the bottom,
// out of the way while a conversation is open
//
export default function NavRail() {
    const user = useAuthStore((state) => state.user);
    const signOut = useAuthStore((state) => state.signOut);
    const connected = useSocketStore((state) => state.connected);
    const openRoom = useRoomStore((state) => state.openRoom);
    const savedRoomId = useSavedRoomId();
    const activeRoom = useActiveRoom();
    const [dialog, setDialog] = useState<"account" | "sign-out" | "guide" | null>(null);
    const guideSeen = useGuideSeen();
    // Beside the column there is room for menus; above the phone's bottom bar there is
    const column = useMediaQuery("(min-width: 48rem)");

    return (
        <nav
            aria-label="Main"
            className={`shrink-0 items-center justify-around gap-1.5 border-t bg-background/80 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:flex md:bg-transparent md:pb-3 md:backdrop-blur-none md:w-15 md:flex-col md:justify-start md:border-0 md:py-3 md:max-h-screen [@media(max-height:26rem)]:md:gap-0 [@media(max-height:26rem)]:md:py-1 ${activeRoom ? "hidden" : "flex"}`}
        >
            <span aria-hidden className="mb-3 hidden md:block [@media(max-height:26rem)]:md:hidden">
                <DotmSquare3
                    size={30}
                    dotSize={4}
                    pattern="outline"
                    color="var(--link)"
                    animated={!connected}
                    opacityBase={1}
                    opacityMid={1}
                    opacityPeak={1}
                />
            </span>

            <RailButton
                label="Chats"
                active={!activeRoom?.isSaved}
                onClick={() => activeRoom?.isSaved && openRoom(null)}
            >
                <ChatsCircleIcon weight={activeRoom?.isSaved ? "regular" : "fill"} />
            </RailButton>
            <RailButton
                label="Saved messages"
                active={activeRoom?.isSaved}
                disabled={!savedRoomId}
                onClick={() => savedRoomId && openRoom(savedRoomId)}
            >
                <BookmarkSimpleIcon weight={activeRoom?.isSaved ? "fill" : "regular"} />
            </RailButton>
            <NotificationBell />

            <span className="hidden flex-1 md:block" />

            <Menu>
                <MenuTrigger aria-label="Theme colour" title="Theme colour" className={railButtonClass}>
                    <PaletteIcon />
                </MenuTrigger>
                <MenuPopup side={column ? "right" : "top"} align={column ? "end" : "center"} className="min-w-0">
                    <div className="px-2 pt-1 pb-2">
                        <div className="mb-2 text-xs font-medium text-muted-foreground">Theme colour</div>
                        <AccentSwatches />
                    </div>
                </MenuPopup>
            </Menu>

            <AnimatedThemeToggler className={railButtonClass} title="Switch theme" />

            <RailButton
                label="Guide"
                badge={!guideSeen}
                onClick={() => {
                    markGuideSeen();
                    setDialog("guide");
                }}
            >
                <BookOpenTextIcon weight={dialog === "guide" ? "fill" : "regular"} />
            </RailButton>

            {user && (
                <Menu>
                    <MenuTrigger
                        aria-label={`Account menu for ${user.username}`}
                        className="rounded-full md:mt-1"
                    >
                        <Avatar
                            id={user.id}
                            name={user.username}
                            src={user.avatar}
                            online={connected}
                            size={36}
                        />
                    </MenuTrigger>
                    <MenuPopup side="top" align="end" className="min-w-52">
                        <div className="px-2 py-1.5 text-sm">
                            <div className="truncate font-semibold">{user.username}</div>
                            <div className="truncate text-muted-foreground">{user.email}</div>
                        </div>
                        <MenuSeparator />
                        <MenuItem onClick={() => setDialog("account")}>
                            <UserCircleIcon />
                            Account
                        </MenuItem>
                        <MenuItem variant="destructive" onClick={() => setDialog("sign-out")}>
                            <SignOutIcon />
                            Sign out
                        </MenuItem>
                    </MenuPopup>
                </Menu>
            )}

            {user && dialog === "account" && (
                <AccountDialog user={user} onClose={() => setDialog(null)} />
            )}
            {dialog === "guide" && <GuideDialog onClose={() => setDialog(null)} />}
            {dialog === "sign-out" && (
                <ConfirmDialog
                    title="Sign out of Orvexa?"
                    description="You'll need to continue with Google to come back. Messages you've written but not sent will be lost."
                    confirmLabel="Sign out"
                    cancelLabel="Stay signed in"
                    onConfirm={signOut}
                    onClose={() => setDialog(null)}
                />
            )}
        </nav>
    );
}
