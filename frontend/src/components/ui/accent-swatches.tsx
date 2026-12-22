"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";
import { ACCENTS, setAccent, useAccent } from "@/lib/theme/accent";

//
// A row of colour dots; the chosen one gets a ring that glides between them
//
export default function AccentSwatches({
    className,
    ringClassName = "ring-foreground",
}: {
    className?: string;
    ringClassName?: string;
}) {
    const current = useAccent();

    return (
        <div role="radiogroup" aria-label="Theme colour" className={cn("flex items-center gap-2", className)}>
            {ACCENTS.map((accent) => {
                const selected = accent.id === current.id;

                return (
                    <button
                        key={accent.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={accent.name}
                        title={accent.name}
                        onClick={() => setAccent(accent.id)}
                        className="relative flex size-7 pointer-coarse:size-9 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-link"
                    >
                        {selected && (
                            <motion.span
                                layoutId="accent-ring"
                                transition={spring}
                                className={cn("absolute inset-0 rounded-full ring-2", ringClassName)}
                            />
                        )}
                        <span
                            className="size-5 pointer-coarse:size-6.5 rounded-full shadow-sm ring-1 ring-black/15 transition-transform duration-150 hover:scale-110"
                            style={{ background: accent.swatch }}
                        />
                    </button>
                );
            })}
        </div>
    );
}
