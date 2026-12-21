import type { Transition } from "motion/react";

// Quick and settled, no wobble: for things that appear in place
export const spring: Transition = { type: "spring", stiffness: 520, damping: 38, mass: 0.8 };

// A little softer: for highlights that glide between items
export const glide: Transition = { type: "spring", stiffness: 420, damping: 36 };

export const fade: Transition = { duration: 0.16, ease: [0.22, 1, 0.36, 1] };
