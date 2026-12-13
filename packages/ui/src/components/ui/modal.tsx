"use client";
import React, { type ReactNode, useEffect, useRef } from "react";

export interface ModalProps {
    /** Whether the modal is open */
    isOpen: boolean;
    /** Callback when modal should close */
    onClose: () => void;
    /** Modal title */
    title?: string;
    /** Modal content */
    children: ReactNode;
    /** Optional footer content (actions, buttons, etc.) */
    footer?: ReactNode;
    /** Size variant */
    size?: "sm" | "md" | "lg" | "xl" | "full";
    /** Whether clicking outside closes the modal */
    closeOnBackdropClick?: boolean;
    /** Whether pressing ESC closes the modal */
    closeOnEsc?: boolean;
    /** Custom className for the modal content */
    className?: string;
    /** Show close button in header */
    showCloseButton?: boolean;
    /** Center content vertically */
    centered?: boolean;
}

export function Modal({
    isOpen,
    onClose,
    title,
    children,
    footer,
    size = "md",
    closeOnBackdropClick = true,
    closeOnEsc = true,
    className = "",
    showCloseButton = true,
    centered = true,
}: ModalProps) {
    const modalRef = useRef<HTMLDivElement>(null);

    // Handle ESC key
    useEffect(() => {
        if (!isOpen || !closeOnEsc) return;

        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                onClose();
            }
        };

        document.addEventListener("keydown", handleEsc);
        return () => document.removeEventListener("keydown", handleEsc);
    }, [isOpen, closeOnEsc, onClose]);

    // Prevent body scroll when modal is open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }

        return () => {
            document.body.style.overflow = "";
        };
    }, [isOpen]);

    // Handle backdrop click
    const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (closeOnBackdropClick && e.target === e.currentTarget) {
            onClose();
        }
    };

    if (!isOpen) return null;

    // Size classes
    const sizeClasses = {
        sm: "max-w-sm",
        md: "max-w-md",
        lg: "max-w-lg",
        xl: "max-w-xl",
        full: "max-w-full mx-4",
    };

    return (
        <div
            className={`fixed inset-0 z-50 flex p-4 ${centered ? "items-center justify-center" : "items-start justify-center pt-20"
                }`}
            style={{
                animation: "modalFadeIn 0.2s ease-out",
            }}
        >
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                onClick={handleBackdropClick}
                style={{
                    animation: "backdropFadeIn 0.2s ease-out",
                }}
            />

            {/* Modal Content */}
            <div
                ref={modalRef}
                className={`
          relative w-full ${sizeClasses[size]}
          rounded-lg shadow-2xl
          flex flex-col max-h-[90vh]
          ${className}
        `}
                style={{
                    animation: "modalSlideIn 0.3s ease-out",
                    background: "var(--lp-card-bg)",
                    color: "var(--lp-card-fg)",
                }}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title ? "modal-title" : undefined}
            >
                {/* Header */}
                {(title || showCloseButton) && (
                    <div className="flex items-center justify-between px-6 py-4 border-b" style={{ borderColor: 'var(--lp-card-border)' }}>
                        {title && (
                            <h2
                                id="modal-title"
                                className="text-xl font-semibold"
                            >
                                {title}
                            </h2>
                        )}
                        {showCloseButton && (
                            <button
                                onClick={onClose}
                                className="ml-auto inline-flex items-center justify-center w-8 h-8 rounded-md hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                                aria-label="Close modal"
                                style={{ color: 'var(--lp-card-fg)' }}
                            >
                                <svg
                                    className="w-5 h-5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            </button>
                        )}
                    </div>
                )}

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-6 py-4 bg-transparent">
                    {children}
                </div>

                {/* Footer */}
                {footer && (
                    <div className="px-6 py-4 border-t" style={{ borderColor: 'var(--lp-card-border)', background: 'var(--lp-card-bg)' }}>
                        {footer}
                    </div>
                )}
            </div>

            {/* Inline animations */}
            <style>{`
        @keyframes backdropFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes modalFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes modalSlideIn {
          from {
            opacity: 0;
            transform: translateY(-20px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
        </div>
    );
}
