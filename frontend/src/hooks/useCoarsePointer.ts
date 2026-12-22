import { useMediaQuery } from "./useMediaQuery";

//
// Whether the main pointer is a finger (phones, tablets) rather than a mouse
//
export function useCoarsePointer() {
    return useMediaQuery("(pointer: coarse)");
}
