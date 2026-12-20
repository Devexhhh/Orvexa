"use client";

import { DotmSquare3 } from "./dotm-square-3";

export default function Loader({ label }: { label: string }) {
    return (
        <div role="status" className="flex flex-col items-center gap-4 text-sm text-muted-foreground">
            <span aria-hidden>
                <DotmSquare3 size={34} dotSize={5} color="var(--link)" />
            </span>
            {label}
        </div>
    );
}
