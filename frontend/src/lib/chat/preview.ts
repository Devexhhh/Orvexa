import { ReplyPreview } from "@/types/message";

//
// One-line description of a message for the sidebar and quoted replies
//
export function messagePreview(
    message: Pick<ReplyPreview, "type" | "content" | "isDeleted">,
) {
    if (message.isDeleted) {
        return "Message deleted";
    }

    return message.type === "IMAGE" ? `Photo: ${message.content}` : message.content;
}
