import { isAxiosError } from "axios";

// The free server sleeps when unused and needs up to a minute to start
const GIVE_UP_AFTER = 90_000;
const RETRY_DELAY = 3000;

//
// While the server starts, its host answers in its place with errors the
// browser reports as "blocked by CORS", so there is no response to read
//
function mayBeStarting(error: unknown) {
    return isAxiosError(error) && (!error.response || error.response.status >= 502);
}

//
// Repeats a request until the server is up. Stops early when the device
// is offline or the answer is no longer wanted.
//
export async function waitForServer<T>(request: () => Promise<T>, stillWanted: () => boolean) {
    const giveUpAt = Date.now() + GIVE_UP_AFTER;

    for (;;) {
        try {
            return await request();
        } catch (error) {
            if (!mayBeStarting(error) || !navigator.onLine || !stillWanted() || Date.now() > giveUpAt) {
                throw error;
            }
        }

        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
    }
}

//
// Starts the server before it is needed. The answer does not matter.
//
export function wakeServer() {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/health`, { mode: "no-cors" }).catch(() => {});
}
