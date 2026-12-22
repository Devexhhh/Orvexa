//
// Puts text on the clipboard. The Clipboard API needs a secure page and
// permission, so when it's refused (plain http on a local network, some
// embedded browsers) this falls back to copying from a hidden text field.
//
export async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        // fall through to the older way
    }

    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    field.style.pointerEvents = "none";
    document.body.appendChild(field);

    const focused = document.activeElement as HTMLElement | null;
    field.select();

    let copied = false;

    try {
        copied = document.execCommand("copy");
    } catch {
        copied = false;
    }

    field.remove();
    focused?.focus?.();

    return copied;
}
