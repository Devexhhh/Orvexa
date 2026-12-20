"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface ModalProps {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}

//
// Native <dialog>: focus trapping, Escape and the backdrop come built in.
// Mount it to open, unmount it to close.
//
export default function Modal({ title, onClose, children }: ModalProps) {
    const ref = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = ref.current;

        dialog?.showModal();

        return () => dialog?.close();
    }, []);

    return (
        <dialog
            ref={ref}
            aria-label={title}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={(event) => {
                if (event.target === ref.current) {
                    onClose();
                }
            }}
            className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-panel text-ink shadow-2xl backdrop:bg-black/50"
        >
            <div className="p-5">
                <div className="mb-4 flex items-center justify-between gap-4">
                    <h2 className="truncate text-xl font-semibold">{title}</h2>
                    <button
                        onClick={onClose}
                        aria-label="Close"
                        className="rounded-lg p-1.5 text-muted hover:bg-ground"
                    >
                        <X size={20} />
                    </button>
                </div>
                {children}
            </div>
        </dialog>
    );
}
