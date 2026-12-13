"use client";
import React, { useEffect, useRef } from "react";
import { NotificationItem, type Notification } from "./notification-item";

export interface NotificationDropdownProps {
    /** Whether dropdown is open */
    isOpen: boolean;
    /** Callback to close dropdown */
    onClose: () => void;
    /** Array of notifications to display */
    notifications: Notification[];
    /** Callback when a notification is marked as read */
    onMarkAsRead?: (id: string) => void;
    /** Callback when mark all as read is clicked */
    onMarkAllAsRead?: () => void;
    /** Callback when a notification is clicked */
    onNotificationClick?: (notification: Notification) => void;
    /** Loading state */
    isLoading?: boolean;
}

export function NotificationDropdown({
    isOpen,
    onClose,
    notifications,
    onMarkAsRead,
    onMarkAllAsRead,
    onNotificationClick,
    isLoading = false,
}: NotificationDropdownProps) {
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close on outside click
    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                onClose();
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isOpen, onClose]);

    // Close on escape
    useEffect(() => {
        if (!isOpen) return;

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
            }
        };

        document.addEventListener("keydown", handleEscape);
        return () => document.removeEventListener("keydown", handleEscape);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const unreadCount = notifications.filter((n) => !n.read).length;

    return (
        <div
            ref={dropdownRef}
            className="
        absolute top-full right-0 mt-2
        w-[400px] max-w-[calc(100vw-2rem)]
        bg-white rounded-lg shadow-xl
        border border-gray-200
        overflow-hidden z-50
      "
            style={{
                animation: "dropdownSlideIn 0.2s ease-out",
            }}
        >
            {/* Header */}
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-gray-900">
                        Notifications
                        {unreadCount > 0 && (
                            <span className="ml-2 text-xs text-gray-300">
                                ({unreadCount} unread)
                            </span>
                        )}
                    </h3>
                    {unreadCount > 0 && onMarkAllAsRead && (
                        <button
                            onClick={onMarkAllAsRead}
                            className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                        >
                            Mark all as read
                        </button>
                    )}
                </div>
            </div>

            {/* Content */}
            <div className="max-h-[500px] overflow-y-auto">
                {isLoading ? (
                    <div className="p-8 text-center">
                        <div className="inline-block w-8 h-8 border-4 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
                        <p className="text-sm text-gray-300 mt-4">Loading...</p>
                    </div>
                ) : notifications.length === 0 ? (
                    <div className="p-8 text-center">
                        <svg
                            className="w-12 h-12 mx-auto text-gray-300"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                            />
                        </svg>
                        <p className="text-sm text-gray-300 mt-4">
                            No notifications yet
                        </p>
                    </div>
                ) : (
                    <>
                        {notifications.map((notification) => (
                            <NotificationItem
                                key={notification.id}
                                notification={notification}
                                onMarkAsRead={onMarkAsRead}
                                onClick={onNotificationClick}
                            />
                        ))}
                    </>
                )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
                <div className="px-4 py-3 border-t border-gray-200 bg-gray-50 text-center">
                    <a
                        href="/notifications"
                        className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                        onClick={onClose}
                    >
                        View all notifications
                    </a>
                </div>
            )}

            {/* Inline animations */}
            <style>{`
        @keyframes dropdownSlideIn {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
        </div>
    );
}
