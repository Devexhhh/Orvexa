"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { GoogleLogoIcon } from "@phosphor-icons/react";
import { BlurFade } from "@/components/ui/blur-fade";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import Silk from "@/components/ui/silk";
import AccentSwatches from "@/components/ui/accent-swatches";
import { useAccent } from "@/lib/theme/accent";
import { useAuthStore } from "@/store/auth.store";

const SIGN_IN_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/auth/google`;

export default function LoginPage() {
    const router = useRouter();
    const status = useAuthStore((state) => state.status);
    const accent = useAccent();

    useEffect(() => {
        if (status === "signed-in") {
            router.replace("/");
        }
    }, [status, router]);

    return (
        <main className="relative flex h-dvh items-end overflow-hidden bg-[#0b090a] p-6 text-[#f5f3f4] sm:p-14">
            {/* Garnet satin that turns towards the cursor */}
            <div aria-hidden className="absolute inset-0">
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
                className="absolute inset-0 bg-[radial-gradient(ellipse_75%_70%_at_0%_100%,#0b090a_20%,transparent_75%)]"
            />

            <BlurFade className="relative pb-6 sm:pb-0" direction="up">
                <h1 className="font-dots text-7xl leading-none tracking-tight sm:text-9xl">
                    Orvexa
                </h1>
                <p className="mt-4 max-w-sm text-base text-[#d3d3d3]">
                    Talk with one person or a whole group, and see who&apos;s around.
                </p>
                <ShimmerButton
                    type="button"
                    onClick={() => window.location.assign(SIGN_IN_URL)}
                    background="#0b090a"
                    shimmerColor={accent.sheen}
                    borderRadius="12px"
                    className="mt-8 gap-2.5 border-[#b1a7a6]/25 px-5 py-3 text-sm font-semibold"
                >
                    <GoogleLogoIcon size={18} weight="bold" />
                    Continue with Google
                </ShimmerButton>
            </BlurFade>
        </main>
    );
}
