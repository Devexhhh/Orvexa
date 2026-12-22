import { useState } from "react";
import toast from "react-hot-toast";
import { apiErrorMessage } from "@/lib/api/client";
import { relicApi } from "@/services/living.service";
import { useLivingStore } from "@/store/living.store";
import { Relic } from "@/types/living";

export const MESSAGE_DRAG_TYPE = "text/x-orvexa-message";

//
// Makes an element a place to drop a dragged message. With a Relic, the
// message joins it; without one, a new Relic starts from it.
//
export function useMessageDrop(roomId: string, relic?: Relic) {
    const [over, setOver] = useState(false);
    const accepts = (event: React.DragEvent) =>
        event.dataTransfer.types.includes(MESSAGE_DRAG_TYPE) && relic?.status !== "ARCHIVED";

    const handlers = {
        onDragOver(event: React.DragEvent) {
            if (accepts(event)) {
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
                setOver(true);
            }
        },
        onDragLeave(event: React.DragEvent) {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setOver(false);
            }
        },
        async onDrop(event: React.DragEvent) {
            if (!accepts(event)) {
                return;
            }

            event.preventDefault();
            setOver(false);

            const messageId = event.dataTransfer.getData(MESSAGE_DRAG_TYPE);
            const living = useLivingStore.getState();

            living.setDragging(null);

            if (!relic) {
                living.startRelic({ roomId, messageIds: [messageId] });
                return;
            }

            if (relic.items.some((item) => item.message.id === messageId)) {
                toast(`It's already in ${relic.title}`);
                return;
            }

            try {
                living.upsertRelic(await relicApi.addItem(roomId, relic.id, messageId));
                toast.success(`Kept in ${relic.title}`);
            } catch (error) {
                toast.error(apiErrorMessage(error, "It could not be added"));
            }
        },
    };

    return { over, handlers };
}
