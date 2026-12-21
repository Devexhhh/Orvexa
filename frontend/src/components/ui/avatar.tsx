import Image from "next/image";
import { personTone } from "@/lib/chat/person-color";

interface AvatarProps {
    id: string;
    name: string;
    src?: string | null;
    online?: boolean;

    // Online but not using any tab or device
    away?: boolean;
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
    away,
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
                    className={`flex size-full items-center justify-center font-semibold text-white ${shape}`}
                    style={{ background: personTone(id), fontSize: size * 0.42 }}
                >
                    {name.trim().charAt(0).toUpperCase()}
                </span>
            )}

            {online && (
                <span className="absolute -right-0.5 -bottom-0.5 flex size-3">
                    {!away && (
                        <span className="absolute inset-0.5 animate-[presence-breathe_2.8s_ease-out_infinite] rounded-full bg-online" />
                    )}
                    <span
                        className={`relative size-3 rounded-full border-2 border-background transition-colors duration-300 ${away ? "bg-background shadow-[inset_0_0_0_2px_var(--online)]" : "bg-online"}`}
                    />
                    <span className="sr-only">{away ? "Away" : "Online"}</span>
                </span>
            )}
        </span>
    );
}
