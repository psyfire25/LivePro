import React from "react";
import { Toast, type ToastProps } from "./toast";

interface ToastContainerProps {
    /** Array of active toasts */
    toasts: Omit<ToastProps, "onDismiss">[];
    /** Callback when a toast is dismissed */
    onDismiss: (id: string) => void;
    /** Position of toast container */
    position?: "top-right" | "top-left" | "bottom-right" | "bottom-left" | "top-center" | "bottom-center";
}

export function ToastContainer({
    toasts,
    onDismiss,
    position = "bottom-right",
}: ToastContainerProps) {
    const positionClasses = {
        "top-right": "top-0 right-0",
        "top-left": "top-0 left-0",
        "bottom-right": "bottom-0 right-0",
        "bottom-left": "bottom-0 left-0",
        "top-center": "top-0 left-1/2 -translate-x-1/2",
        "bottom-center": "bottom-0 left-1/2 -translate-x-1/2",
    };

    return (
        <div
            className={`fixed z-50 p-4 pointer-events-none ${positionClasses[position]}`}
            aria-live="polite"
            aria-atomic="true"
        >
            <div className="flex flex-col gap-2 max-w-md">
                {toasts.map((toast) => (
                    <Toast key={toast.id} {...toast} onDismiss={onDismiss} />
                ))}
            </div>
        </div>
    );
}
