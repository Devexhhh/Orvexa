"use client";

import { useEffect, useState } from "react";

const SHOW_AFTER = 4000;

//
// Explains a long wait, and stays out of the way of a short one
//
export default function SlowServerNote() {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setVisible(true), SHOW_AFTER);

        return () => clearTimeout(timer);
    }, []);

    return (
        <p role="status" className="mt-4 min-h-10 max-w-xs text-center text-sm text-balance opacity-70">
            {visible && "The server is waking up. This can take up to a minute."}
        </p>
    );
}
