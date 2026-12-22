import toast from "react-hot-toast";

//
// Scroll a message on screen into view and flash it
//
export function jumpToMessage(messageId: string) {
    const row = document.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(messageId)}"]`);

    if (!row) {
        toast("That message is further up. Scroll up to load it.", { id: "jump" });
        return false;
    }

    row.scrollIntoView({ block: "center", behavior: "smooth" });
    row.classList.remove("search-flash");
    void row.offsetWidth;
    row.classList.add("search-flash");

    return true;
}
