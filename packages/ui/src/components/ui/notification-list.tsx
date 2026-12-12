"use client";
import React, { useState } from "react";
import { NotificationItem, type Notification } from "./notification-item";

export interface NotificationListProps {
    /** Array of notifications */
    notifications: Notification[];
    /** Callback when a notification is marked as read */
    onMarkAsRead?: (id: string) => void;
    /** Callback when a notification is deleted */
    onDelete?: (id: string) => void;
    /** Callback when a notification is clicked */
    onNotificationClick?: (notification: Notification) => void;
    /** Callback to load more notifications */
    onLoadMore?: () => void;
    /** Whether more notifications are available */
    hasMore?: boolean;
    /** Loading state */
    isLoading?: boolean;
    /** Empty state message */
    emptyMessage?: string;
}

export function NotificationList({
    notifications,
    onMarkAsRead,
    onDelete,
    onNotificationClick,
    onLoadMore,
    hasMore = false,
    isLoading = false,
    emptyMessage = "No notifications yet",
}: NotificationListProps) {
    const [filter, setFilter] = useState<"all" | "unread">("all");

    const filteredNotifications =
        filter === "unread"
            ? notifications.filter((n) => !n.read)
            : notifications;

    const unreadCount = notifications.filter((n) => !n.read).length;

    return (
        <div className="w-full max-w-4xl mx-auto">
            {/* Header */}
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                    Notifications
                </h1>
                {unreadCount > 0 && (
                    <p className="text-sm text-gray-600">
                        You have {unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}
                    </p>
                )}
            </div>

            {/* Filters */}
            <div className="flex gap-2 mb-4">
                <button
                    onClick={() => setFilter("all")}
                    className={`
            px-4 py-2 rounded-md text-sm font-medium
            transition-colors
            ${filter === "all"
                            ? "bg-blue-600 text-white"
                            : "bg-gray-100 text-gray-300 hover:bg-gray-200"
                        }
          `}
                >
                    All ({notifications.length})
                </button>
                <button
                    onClick={() => setFilter("unread")}
                    className={`
            px-4 py-2 rounded-md text-sm font-medium
            transition-colors
            ${filter === "unread"
                            ? "bg-blue-600 text-white"
                            : "bg-gray-100 text-gray-300 hover:bg-gray-200"
                        }
          `}
                >
                    Unread ({unreadCount})
                </button>
            </div>

            {/* List */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                {isLoading && notifications.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="inline-block w-8 h-8 border-4 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
                        <p className="text-sm text-gray-300 mt-4">Loading notifications...</p>
                    </div>
                ) : filteredNotifications.length === 0 ? (
                    <div className="p-12 text-center">
                        <svg
                            className="w-16 h-16 mx-auto text-gray-300"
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
                        <p className="text-gray-300 mt-4">{emptyMessage}</p>
                    </div>
                ) : (
                    <>
                        {filteredNotifications.map((notification) => (
                            <NotificationItem
                                key={notification.id}
                                notification={notification}
                                onMarkAsRead={onMarkAsRead}
                                onDismiss={onDelete}
                                onClick={onNotificationClick}
                            />
                        ))}
                    </>
                )}

                {/* Load More */}
                {hasMore && !isLoading && (
                    <div className="p-4 border-t border-gray-200 text-center">
                        <button
                            onClick={onLoadMore}
                            className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                        >
                            Load more
                        </button>
                    </div>
                )}

                {/* Loading more indicator */}
                {isLoading && notifications.length > 0 && (
                    <div className="p-4 border-t border-gray-200 text-center">
                        <div className="inline-block w-5 h-5 border-2 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
                    </div>
                )}
            </div>
        </div>
    );
}
