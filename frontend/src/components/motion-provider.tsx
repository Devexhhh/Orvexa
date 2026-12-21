"use client";

import { MotionConfig } from "motion/react";

//
// Motion follows the system "reduce motion" setting everywhere
//
export default function MotionProvider({ children }: { children: React.ReactNode }) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
