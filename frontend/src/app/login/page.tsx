"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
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
        <main className="flex h-dvh items-end bg-[#24357a] p-6 text-white sm:items-center sm:p-16">
            <div className="max-w-xl pb-8 sm:pb-0">
                <h1 className="text-6xl font-bold tracking-tight sm:text-8xl">Orvexa</h1>
                <p className="mt-4 max-w-sm text-lg text-white/85">
                    Talk with one person or a whole group, and see who&apos;s around.
                </p>
                <a
                    href={`${process.env.NEXT_PUBLIC_API_URL}/api/auth/google`}
                    className="mt-10 inline-block rounded-lg bg-white px-6 py-3 font-semibold text-[#24357a] outline-white hover:bg-white/90"
                >
                    Continue with Google
                </a>
            </div>
        </main>
    );
}
