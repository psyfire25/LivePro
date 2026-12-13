"use client";

import { BookingCalendar } from "./booking-calendar";
import type { Booking } from "./types";

interface TalentScheduleViewProps {
    bookings: Booking[];
}

export function TalentScheduleView({ bookings }: TalentScheduleViewProps) {
    // Filter to only confirmed and in-progress bookings for talent view
    const confirmedBookings = bookings.filter(
        (b) => b.status === 'confirmed' || b.status === 'in-progress' || b.status === 'completed'
    );

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold">My Schedule</h2>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">
                        Your confirmed bookings and events
                    </p>
                </div>
                <div className="text-right">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Total Events</p>
                    <p className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                        {confirmedBookings.length}
                    </p>
                </div>
            </div>

            <BookingCalendar bookings={confirmedBookings} />
        </div>
    );
}
