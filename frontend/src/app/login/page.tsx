"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { DiamondsFourIcon, FilmReelIcon, GitBranchIcon, GoogleLogoIcon, PulseIcon } from "@phosphor-icons/react";
import { BlurFade } from "@/components/ui/blur-fade";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import Silk from "@/components/ui/silk";
import AccentSwatches from "@/components/ui/accent-swatches";
import SlowServerNote from "@/components/ui/slow-server-note";
import { wakeServer } from "@/lib/api/wait-for-server";
import { startSignIn } from "@/lib/auth/sign-in-history";
import { useAccent } from "@/lib/theme/accent";
import { useAuthStore } from "@/store/auth.store";

const SIGN_IN_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/auth/google`;

// What makes Orvexa more than a list of messages
const FEATURES = [
    { Icon: GitBranchIcon, name: "Drifts", text: "Take a side topic somewhere quieter, then bring the answer back." },
    { Icon: DiamondsFourIcon, name: "Relics", text: "Keep the plans, decisions and memories a chat would bury." },
    { Icon: PulseIcon, name: "Pulse", text: "Feel the mood of a room before you say a word." },
    { Icon: FilmReelIcon, name: "Replay", text: "Watch how a conversation unfolded, chapter by chapter." },
];

export default function LoginPage() {
    const router = useRouter();
    const status = useAuthStore((state) => state.status);
    const accent = useAccent();

    // Google sends people back to the server, so have it ready by then
    useEffect(wakeServer, []);

    useEffect(() => {
        if (status === "signed-in") {
            router.replace("/");
        }
    }, [status, router]);

    return (
        <main className="relative flex h-dvh flex-col overflow-x-hidden overflow-y-auto bg-[#0b090a] p-6 pt-20 text-[#f5f3f4] sm:p-14">
            {/* Garnet satin that turns towards the cursor */}
            <div aria-hidden className="fixed inset-0">
                <Silk
                    color={accent.silk}
                    sheenColor={accent.sheen}
                    speed={3}
                    scale={1.1}
                    sheen={0.6}
                    glow={0.2}
                    rotation={-0.35}
                    dpr={1}
                />
            </div>

            <AccentSwatches
                className="absolute top-5 right-5 z-10 rounded-full bg-[#0b090a]/55 p-1.5 backdrop-blur-md sm:top-8 sm:right-8"
                ringClassName="ring-[#f5f3f4]"
            />

            {/* Keeps the text readable over the brightest folds */}
            <div
                aria-hidden
                className="fixed inset-0 bg-[radial-gradient(ellipse_130%_95%_at_0%_100%,#0b090a_30%,transparent_80%)] sm:bg-[radial-gradient(ellipse_80%_95%_at_0%_100%,#0b090a_25%,transparent_78%)]"
            />

            {status === "loading" && (
                <div className="relative m-auto">
                    <SlowServerNote />
                </div>
            )}

            {/* Someone already signed in is on the way to their chats */}
            {(status === "signed-out" || status === "unreachable") && (
                <BlurFade className="relative mt-auto pb-6 sm:pb-0" direction="up">
                    <h1 className="font-dots text-7xl leading-none tracking-tight sm:text-9xl">
                        Orvexa
                    </h1>
                    <p className="mt-5 max-w-md font-serif text-3xl leading-tight text-balance sm:text-4xl">
                        Most chats scroll away. This one remembers.
                    </p>
                    <p className="mt-3 max-w-md text-base text-[#d3d3d3]">
                        Talk with one person or a whole group, in a place where conversations
                        branch, leave something behind, and can be lived again.
                    </p>
                    <ul className="mt-7 grid max-w-2xl gap-x-10 gap-y-4 sm:grid-cols-2">
                        {FEATURES.map(({ Icon, name, text }) => (
                            <li key={name} className="flex gap-3">
                                <Icon aria-hidden size={20} className="mt-0.5 shrink-0" />
                                <p className="text-sm text-[#b1a7a6]">
                                    <span className="block font-semibold text-[#f5f3f4]">{name}</span>
                                    {text}
                                </p>
                            </li>
                        ))}
                    </ul>
                    <ShimmerButton
                        type="button"
                        onClick={() => startSignIn(SIGN_IN_URL)}
                        background="#0b090a"
                        shimmerColor={accent.sheen}
                        borderRadius="12px"
                        className="mt-8 gap-2.5 border-[#b1a7a6]/25 px-5 py-3 text-sm font-semibold"
                    >
                        <GoogleLogoIcon size={18} weight="bold" />
                        Continue with Google
                    </ShimmerButton>
                </BlurFade>
            )}
        </main>
    );
}
