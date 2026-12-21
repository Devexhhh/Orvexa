//
// Every person gets one hue, derived from their id, used for their
// avatar, name and quoted replies everywhere in the app
//
export function personColor(userId: string) {
    let hash = 2166136261;

    for (const char of userId) {
        hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    }

    //
    // 12 evenly spaced hues are easier to tell apart than 360
    //
    return `oklch(var(--person-l) var(--person-c) ${(hash % 12) * 30})`;
}
