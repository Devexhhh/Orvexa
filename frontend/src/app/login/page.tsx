"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { GoogleLogoIcon } from "@phosphor-icons/react";
import { BlurFade } from "@/components/ui/blur-fade";
import DotField from "@/components/ui/dot-field";
import { useAuthStore } from "@/store/auth.store";

export default function LoginPage() {
    const router = useRouter();
    const status = useAuthStore((state) => state.status);

    useEffect(() => {
        if (status === "signed-in") {
            router.replace("/");
        }
    }, [status, router]);

    return (
        <main className="relative flex h-dvh items-end overflow-hidden bg-[#1c2a96] p-6 text-white sm:p-14">
            {/* The dots fade out behind the text */}
            <div
                aria-hidden
                className="absolute inset-0 mask-[radial-gradient(ellipse_70%_75%_at_0%_100%,transparent_45%,black)]"
            >
                <DotField
                    dotRadius={2}
                    dotSpacing={18}
                    gradientFrom="#7f92ff"
                    gradientTo="#ffffff"
                    baseOpacity={0.6}
                    waveAmplitude={7}
                    sparkle
                    intro={false}
                    maxDevicePixelRatio={1.5}
                />
            </div>

            <BlurFade className="relative pb-6 sm:pb-0" direction="up">
                <h1 className="font-dots text-7xl leading-none tracking-tight sm:text-9xl">
                    Orvexa
                </h1>
                <p className="mt-4 max-w-sm text-base text-white/90">
                    Talk with one person or a whole group, and see who&apos;s around.
                </p>
                <a
                    href={`${process.env.NEXT_PUBLIC_API_URL}/api/auth/google`}
                    className="mt-8 inline-flex items-center gap-2.5 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#1c2a96] outline-white transition-transform hover:bg-white/90 active:scale-98"
                >
                    <GoogleLogoIcon size={18} weight="bold" />
                    Continue with Google
                </a>
            </BlurFade>
        </main>
    );
}
