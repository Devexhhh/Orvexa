import {
    CalendarCheckIcon,
    FlagPennantIcon,
    type Icon,
    QuotesIcon,
    ScalesIcon,
    SparkleIcon,
    StackIcon,
} from "@phosphor-icons/react";
import { RelicType } from "@/types/living";

//
// How each kind of Relic is named, drawn and explained
//
export const RELIC_KINDS: Record<RelicType, { name: string; icon: Icon; hint: string }> = {
    MEMORY: { name: "Memory", icon: SparkleIcon, hint: "Messages and photos worth keeping together" },
    DECISION: { name: "Decision", icon: ScalesIcon, hint: "A question, its options, votes and the outcome" },
    PLAN: { name: "Plan", icon: CalendarCheckIcon, hint: "A date, a place, tasks and who's in" },
    COLLECTION: { name: "Collection", icon: StackIcon, hint: "Links, photos and files on one topic" },
    QUOTE: { name: "Quote", icon: QuotesIcon, hint: "A line someone said that the room should keep" },
    MILESTONE: { name: "Milestone", icon: FlagPennantIcon, hint: "Something the room reached" },
};

export const RELIC_ORDER: RelicType[] = ["MEMORY", "DECISION", "PLAN", "COLLECTION", "QUOTE", "MILESTONE"];

//
// A Relic's own mark: its kind's icon on a faceted, accent-tinted tile
//
export function RelicGlyph({
    type,
    size = 36,
    dim = false,
}: {
    type: RelicType;
    size?: number;
    dim?: boolean;
}) {
    const KindIcon = RELIC_KINDS[type].icon;

    return (
        <span
            aria-hidden
            className={`relative flex shrink-0 items-center justify-center rounded-[30%] text-primary-foreground shadow-sm ring-1 ring-black/5 ${dim ? "opacity-55 grayscale" : ""}`}
            style={{
                width: size,
                height: size,
                background:
                    "conic-gradient(from 210deg at 30% 25%, color-mix(in oklab, var(--primary), white 28%), var(--primary) 35%, var(--primary-deep) 70%, color-mix(in oklab, var(--primary), white 18%))",
            }}
        >
            <span className="absolute inset-[3px] rounded-[28%] bg-linear-to-br from-white/25 to-transparent" />
            <KindIcon size={size * 0.5} weight="duotone" className="relative" />
        </span>
    );
}
