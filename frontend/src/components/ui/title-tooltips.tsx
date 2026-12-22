"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";

//
// Gives every element with a `title` the app's own tooltip instead of the
// browser's grey box. The title moves to data-tip on first hover so the
// native one never shows; buttons without another name keep it as their
// aria-label, so screen readers still hear it.
//

const OPEN_DELAY = 450;
// Moving straight from one hint to the next shows it at once
const WARM_WINDOW = 400;
const GAP = 6;
const EDGE = 8;

type Tip = { el: HTMLElement; text: string };

function tipTarget(node: EventTarget | null): Tip | null {
    if (!(node instanceof Element)) {
        return null;
    }

    const el = node.closest<HTMLElement>("[title], [data-tip]");

    if (!el || el.closest("[data-no-tip]")) {
        return null;
    }

    const title = el.getAttribute("title");

    if (title !== null) {
        el.removeAttribute("title");

        if (title.trim()) {
            el.dataset.tip = title;
        }

        if (title.trim() && !el.hasAttribute("aria-label") && !el.textContent?.trim()) {
            el.setAttribute("aria-label", title);
        }
    }

    // A button whose menu is open already shows what it does
    if (el.getAttribute("aria-expanded") === "true") {
        return null;
    }

    const text = el.dataset.tip?.trim();

    return text ? { el, text } : null;
}

export default function TitleTooltips() {
    const [tip, setTip] = useState<Tip | null>(null);
    const popup = useRef<HTMLDivElement>(null);
    const timer = useRef<number | undefined>(undefined);
    const lastClosed = useRef(0);
    const current = useRef<Tip | null>(null);
    // The element just pressed; it shows no hint until the pointer leaves it,
    // so a hint never sits on top of the menu that press opened
    const pressed = useRef<HTMLElement | null>(null);

    useEffect(() => {
        function close() {
            window.clearTimeout(timer.current);

            if (current.current) {
                lastClosed.current = performance.now();
            }

            current.current = null;
            setTip(null);
        }

        function open(next: Tip) {
            window.clearTimeout(timer.current);

            if (current.current?.el === next.el) {
                return;
            }

            const show = () => {
                current.current = next;
                setTip(next);
            };

            const warm = current.current || performance.now() - lastClosed.current < WARM_WINDOW;

            if (warm) {
                show();
            } else {
                timer.current = window.setTimeout(show, OPEN_DELAY);
            }
        }

        function onOver(event: PointerEvent) {
            if (event.pointerType !== "mouse") {
                return;
            }

            const next = tipTarget(event.target);

            if (next && next.el !== pressed.current) {
                open(next);
            } else if (current.current || timer.current) {
                close();
            }
        }

        function onOut(event: PointerEvent) {
            const left = pressed.current;

            if (left && !(event.relatedTarget instanceof Node && left.contains(event.relatedTarget))) {
                pressed.current = null;
            }

            const from = current.current?.el;

            if (from && event.relatedTarget instanceof Node && from.contains(event.relatedTarget)) {
                return;
            }

            if (!tipTarget(event.relatedTarget)) {
                close();
            }
        }

        // Keyboard users get the hint on focus
        function onFocus(event: FocusEvent) {
            if (!(event.target instanceof Element) || !event.target.matches(":focus-visible")) {
                return;
            }

            const next = tipTarget(event.target);

            if (next && next.el === event.target) {
                open(next);
            }
        }

        document.addEventListener("pointerover", onOver);
        document.addEventListener("pointerout", onOut);
        document.addEventListener("focusin", onFocus);
        document.addEventListener("focusout", close);
        function onPress(event: PointerEvent) {
            pressed.current = tipTarget(event.target)?.el ?? null;
            close();
        }

        document.addEventListener("pointerdown", onPress, true);
        document.addEventListener("keydown", close, true);
        document.addEventListener("scroll", close, true);
        window.addEventListener("blur", close);

        return () => {
            window.clearTimeout(timer.current);
            document.removeEventListener("pointerover", onOver);
            document.removeEventListener("pointerout", onOut);
            document.removeEventListener("focusin", onFocus);
            document.removeEventListener("focusout", close);
            document.removeEventListener("pointerdown", onPress, true);
            document.removeEventListener("keydown", close, true);
            document.removeEventListener("scroll", close, true);
            window.removeEventListener("blur", close);
        };
    }, []);

    // Above the element, or below when there is no room; kept on screen.
    // Written straight to the popup's style, before it paints.
    useLayoutEffect(() => {
        const box = popup.current;

        if (!tip || !box || !tip.el.isConnected) {
            return;
        }

        const anchor = tip.el.getBoundingClientRect();
        // offset sizes ignore the entrance scale
        const width = box.offsetWidth;
        const height = box.offsetHeight;
        const below = anchor.top - height - GAP < EDGE;
        const left = Math.min(Math.max(anchor.left + anchor.width / 2 - width / 2, EDGE), window.innerWidth - width - EDGE);

        box.style.left = `${left}px`;
        box.style.top = `${below ? anchor.bottom + GAP : anchor.top - height - GAP}px`;
        box.style.transformOrigin = below ? "top center" : "bottom center";
        box.style.visibility = "visible";
    }, [tip]);

    if (typeof document === "undefined") {
        return null;
    }

    return createPortal(
        <AnimatePresence>
            {tip && (
                <motion.div
                    key={tip.text}
                    ref={popup}
                    role="tooltip"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.08 } }}
                    transition={{ duration: 0.14, ease: "easeOut" }}
                    style={{ left: 0, top: 0, visibility: "hidden" }}
                    className="pointer-events-none fixed z-[100] max-w-64 rounded-md border bg-popover px-2 py-1 text-xs text-balance text-popover-foreground shadow-md/5"
                >
                    {tip.text}
                </motion.div>
            )}
        </AnimatePresence>,
        document.body,
    );
}
