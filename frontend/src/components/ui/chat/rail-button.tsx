import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../tooltip";
import { motion } from "motion/react";
import { glide } from "@/lib/motion";

interface RailButtonProps extends React.ComponentProps<"button"> {
    label: string;
    active?: boolean;
    badge?: boolean;
}

export const railButtonClass =
    "relative flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-[color,background-color,scale] duration-150 hover:bg-accent active:scale-90 hover:text-foreground [&_svg]:size-5.5";

export default function RailButton({
    label,
    active,
    badge,
    children,
    ...props
}: RailButtonProps) {
    const column = useMediaQuery("(min-width: 48rem)");

    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <button
                        type="button"
                        aria-label={label}
                        aria-current={active || undefined}
                        className={cn(
                            railButtonClass,
                            active &&
                                "text-primary-foreground hover:bg-transparent hover:text-primary-foreground",
                        )}
                        {...props}
                    />
                }
            >
                {active && (
                    <motion.span
                        layoutId="rail-active"
                        transition={glide}
                        className="absolute inset-0 rounded-xl bg-primary"
                    />
                )}
                <span className="relative flex">{children}</span>
                {badge && (
                    <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full border-2 border-background bg-destructive" />
                )}
            </TooltipTrigger>
            <TooltipPopup side={column ? "right" : "top"}>{label}</TooltipPopup>
        </Tooltip>
    );
}
