import { cn } from "@/lib/utils";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../tooltip";

interface RailButtonProps extends React.ComponentProps<"button"> {
    label: string;
    active?: boolean;
    badge?: boolean;
}

export const railButtonClass =
    "relative flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-foreground [&_svg]:size-5.5";

export default function RailButton({
    label,
    active,
    badge,
    children,
    ...props
}: RailButtonProps) {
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
                                "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                        )}
                        {...props}
                    />
                }
            >
                {children}
                {badge && (
                    <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full border-2 border-background bg-destructive" />
                )}
            </TooltipTrigger>
            <TooltipPopup side="right">{label}</TooltipPopup>
        </Tooltip>
    );
}
