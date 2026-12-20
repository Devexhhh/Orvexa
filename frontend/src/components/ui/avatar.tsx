import Image from "next/image";
import { personColor } from "@/lib/chat/person-color";

interface AvatarProps {
    id: string;
    name: string;
    src?: string | null;
    online?: boolean;
    size?: number;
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
}: AvatarProps) {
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
                    className="size-full rounded-full object-cover"
                />
            ) : (
                <span
                    aria-hidden
                    className="flex size-full items-center justify-center rounded-full font-semibold text-panel"
                    style={{ background: personColor(id), fontSize: size * 0.42 }}
                >
                    {name.trim().charAt(0).toUpperCase()}
                </span>
            )}

            {online && (
                <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-panel bg-online">
                    <span className="sr-only">Online</span>
                </span>
            )}
        </span>
    );
}
