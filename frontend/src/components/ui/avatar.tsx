import Image from "next/image";
import { personColor } from "@/lib/chat/person-color";

interface AvatarProps {
    id: string;
    name: string;
    src?: string | null;
    online?: boolean;
    size?: number;

    //
    // Groups are squares, people are circles
    //
    group?: boolean;
}

//
// Photo, or the person's initial on their own colour
//
export default function Avatar({
    id,
    name,
    src,
    online,
    size = 40,
    group,
}: AvatarProps) {
    const shape = group ? "rounded-xl" : "rounded-full";

    return (
        <span
            className="relative inline-block shrink-0"
            style={{ width: size, height: size }}
        >
            {src ? (
                <Image
                    src={src}
                    alt=""
                    width={size}
                    height={size}
                    unoptimized
                    referrerPolicy="no-referrer"
                    className={`size-full object-cover ${shape}`}
                />
            ) : (
                <span
                    aria-hidden
                    className={`flex size-full items-center justify-center font-semibold text-white dark:text-background ${shape}`}
                    style={{ background: personColor(id), fontSize: size * 0.42 }}
                >
                    {name.trim().charAt(0).toUpperCase()}
                </span>
            )}

            {online && (
                <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-background bg-online">
                    <span className="sr-only">Online</span>
                </span>
            )}
        </span>
    );
}
