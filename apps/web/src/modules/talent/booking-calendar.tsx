"use client";

import { Booking } from "./types";

interface BookingCalendarProps {
    bookings: Booking[];
    onBookingClick?: (booking: Booking) => void;
}

export function BookingCalendar({ bookings, onBookingClick }: BookingCalendarProps) {
    // Group bookings by date
    const bookingsByDate: { [key: string]: Booking[] } = {};
    bookings.forEach((booking) => {
        const dateKey = new Date(booking.startDateTime).toISOString().slice(0, 10);
        (bookingsByDate[dateKey] ??= []).push(booking);
    });

    const sortedDates = Object.keys(bookingsByDate).sort();

    return (
        <div className="space-y-6">
            {sortedDates.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                    <p>No bookings scheduled.</p>
                </div>
            ) : (
                sortedDates.map((date) => {
                    const dayBookings = bookingsByDate[date] ?? [];
                    return (
                    <div key={date} className="space-y-3">
                        <h3 className="font-semibold text-lg flex items-center gap-2">
                            <span className="text-purple-600 dark:text-purple-400">
                                {new Date(date).toLocaleDateString('en-US', {
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                })}
                            </span>
                            <span className="text-sm text-gray-500 font-normal">
                                ({dayBookings.length} {dayBookings.length === 1 ? 'booking' : 'bookings'})
                            </span>
                        </h3>
                        <div className="grid gap-3 md:grid-cols-2">
                            {dayBookings.map((booking) => {
                                const startTime = new Date(booking.startDateTime).toLocaleTimeString('en-US', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                });
                                const endTime = new Date(booking.endDateTime).toLocaleTimeString('en-US', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                });

                                return (
                                    <div
                                        key={booking.id}
                                        onClick={() => onBookingClick?.(booking)}
                                        className={`lp-card p-4 space-y-2 ${onBookingClick ? 'cursor-pointer hover:shadow-lg' : ''
                                            } transition-shadow border-l-4 ${booking.status === 'confirmed'
                                                ? 'border-green-500'
                                                : booking.status === 'pending'
                                                    ? 'border-yellow-500'
                                                    : booking.status === 'in-progress'
                                                        ? 'border-blue-500'
                                                        : booking.status === 'completed'
                                                            ? 'border-gray-400'
                                                            : 'border-red-500'
                                            }`}
                                    >
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <h4 className="font-semibold">{booking.eventName}</h4>
                                                <p className="text-sm text-gray-600 dark:text-gray-400">
                                                    {booking.talentName}
                                                </p>
                                            </div>
                                            <span
                                                className={`px-2 py-1 rounded-full text-xs font-medium ${booking.status === 'confirmed'
                                                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                                        : booking.status === 'pending'
                                                            ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                                                            : booking.status === 'in-progress'
                                                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                                                                : booking.status === 'completed'
                                                                    ? 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400'
                                                                    : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                                    }`}
                                            >
                                                {booking.status}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                                            <span>🕐</span>
                                            <span>{startTime} - {endTime}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                                            <span>📍</span>
                                            <span>{booking.eventLocation}</span>
                                        </div>
                                        {booking.description && (
                                            <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                                                {booking.description}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    );
                })
            )}
        </div>
    );
}
