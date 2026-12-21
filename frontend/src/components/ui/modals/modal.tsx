"use client";

import {
    Dialog,
    DialogHeader,
    DialogPanel,
    DialogPopup,
    DialogTitle,
} from "../dialog";

interface ModalProps {
    title: string;
    onClose: () => void;
    children: React.ReactNode;
}

//
// Mount it to open, unmount it to close
//
export default function Modal({ title, onClose, children }: ModalProps) {
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogPopup className="max-w-md">
                <DialogHeader>
                    <DialogTitle className="truncate pr-8 leading-tight">{title}</DialogTitle>
                </DialogHeader>
                <DialogPanel>{children}</DialogPanel>
            </DialogPopup>
        </Dialog>
    );
}
