//
// Signing in goes through Google's pages, and a site cannot delete those from
// the browser history. Instead, once signed in, we jump back to the entry the
// sign-in started from and that entry becomes the chats. Everything after it
// is then "forward", so Back never shows the sign-in pages again.
//
const KEY = "signInHistoryLength";

// Browsers stop counting here, which would make the distance wrong
const MAX_HISTORY = 50;

//
// Leaves for the sign-in page. history.length is only our position when no
// pages lie ahead of us; adding an entry drops those, and the sign-in page
// then takes that entry's place.
//
export function startSignIn(url: string) {
    window.history.pushState(null, "", window.location.href);
    sessionStorage.setItem(KEY, String(window.history.length - 1));
    window.location.replace(url);
}

//
// Returns false when the distance is not known for sure
//
export function returnToSignInStart() {
    const start = Number(sessionStorage.getItem(KEY));
    const steps = window.history.length - start;

    sessionStorage.removeItem(KEY);

    if (!start || steps < 1 || window.history.length >= MAX_HISTORY) {
        return false;
    }

    window.history.go(-steps);

    return true;
}
