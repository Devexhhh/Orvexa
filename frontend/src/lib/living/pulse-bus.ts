//
// Moments the Pulse field reacts to (a ripple, a new light, a landmark).
// Fired from socket events; the field listens while its room is open.
//
export type PulseMoment = "message" | "reaction" | "drift" | "landmark" | "signal";

type Listener = (roomId: string, moment: PulseMoment, userId?: string) => void;

const listeners = new Set<Listener>();

export const pulseBus = {
    emit(roomId: string, moment: PulseMoment, userId?: string) {
        listeners.forEach((listener) => listener(roomId, moment, userId));
    },

    subscribe(listener: Listener) {
        listeners.add(listener);

        return () => {
            listeners.delete(listener);
        };
    },
};
