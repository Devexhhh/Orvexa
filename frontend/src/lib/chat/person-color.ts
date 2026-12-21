//
// Every person gets one of four palette tones, derived from their id, used
// for their avatar, name and quoted replies everywhere in the app
//
function toneIndex(userId: string) {
    let hash = 2166136261;

    for (const char of userId) {
        hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
    }

    return hash % 4;
}

// Background behind a person's initial
export function personTone(userId: string) {
    return `var(--person-${toneIndex(userId)})`;
}

// Names and reply borders: readable on cards in both themes
export function personColor(userId: string) {
    return `var(--person-text-${toneIndex(userId)})`;
}
