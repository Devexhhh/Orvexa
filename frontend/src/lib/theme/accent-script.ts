//
// Shared by the server layout and the client: no React here
//
export const ACCENT_IDS = ["red", "blue", "teal", "violet", "grey"] as const;

export const ACCENT_STORAGE_KEY = "accent";

// Runs before the first paint (inlined in the page head)
export const applyAccentScript = `try {
    const accent = localStorage.getItem("${ACCENT_STORAGE_KEY}");
    if (${JSON.stringify(ACCENT_IDS)}.includes(accent)) {
        document.documentElement.dataset.accent = accent;
    }
} catch {}`;
