"use client";

import { Gradient, Card, Button } from "@repo/ui";
import type { TalentProfile, Booking, Contract } from "./types";

interface TalentDashboardProps {
    profile: TalentProfile;
    upcomingBookings: Booking[];
    activeContracts: Contract[];
    unreadMessages: number;
    onEditProfile: () => void;
    onViewSchedule: () => void;
    onEditRequirements: () => void;
}

export function TalentDashboard({
    profile,
    upcomingBookings,
    activeContracts,
    unreadMessages,
    onEditProfile,
    onViewSchedule,
    onEditRequirements,
}: TalentDashboardProps) {
    const nextBooking = upcomingBookings[0];

    return (
        <div className="space-y-8">
            {/* Hero Section */}
            <section className="relative overflow-hidden lp-card lp-card-lg lp-hero-bg min-h-[300px] flex flex-col justify-center">
                <Gradient className="opacity-30" conic />
                <div className="relative z-10">
                    <div className="flex items-center gap-6">
                        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex-shrink-0 flex items-center justify-center text-white text-4xl font-bold shadow-lg">
                            {profile.name.charAt(0)}
                        </div>
                        <div>
                            <h1 className="text-5xl font-bold tracking-tight">
                                Welcome back, {profile.name.split(' ')[0]}
                            </h1>
                            <p className="mt-2 text-xl opacity-80">
                                {profile.specialty} • {profile.status === 'available' ? '✅ Available' : profile.status === 'booked' ? '📅 Booked' : '⏸️ Unavailable'}
                            </p>
                        </div>
                    </div>
                    <div className="mt-8 flex gap-4">
                        <Button onClick={onViewSchedule}>View Schedule</Button>
                        <Button variant="outline" className="bg-white/50 backdrop-blur-sm hover:bg-white/80" onClick={onEditProfile}>
                            Edit Profile
                        </Button>
                        <Button variant="outline" className="bg-white/50 backdrop-blur-sm hover:bg-white/80" onClick={onEditRequirements}>
                            Requirements
                        </Button>
                    </div>
                </div>
            </section>

            {/* Stats Cards */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                <Card
                    title="Upcoming Bookings"
                    href="#"
                >
                    <div className="text-4xl font-bold mt-2 bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                        {upcomingBookings.length}
                    </div>
                    <div className="text-sm opacity-70 mt-1">
                        {upcomingBookings.length === 1 ? 'event scheduled' : 'events scheduled'}
                    </div>
                </Card>

                <Card
                    title="Active Contracts"
                    href="#"
                >
                    <div className="text-4xl font-bold mt-2 bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                        {activeContracts.length}
                    </div>
                    <div className="text-sm opacity-70 mt-1">
                        Active agreements
                    </div>
                </Card>

                <Card
                    title="Messages"
                    href="#"
                >
                    <div className="text-4xl font-bold mt-2 bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent">
                        {unreadMessages}
                    </div>
                    <div className="text-sm opacity-70 mt-1">
                        {unreadMessages === 1 ? 'new message' : 'new messages'}
                    </div>
                </Card>

                <Card
                    title="Profile Status"
                    href="#"
                >
                    <div className="text-4xl font-bold mt-2 bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
                        {profile.skills.length}
                    </div>
                    <div className="text-sm opacity-70 mt-1">
                        Skills listed
                    </div>
                </Card>
            </div>

            {/* Next Booking or Empty State */}
            {nextBooking ? (
                <section className="lp-card p-6">
                    <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                        <span>🎯</span>
                        <span>Next Up</span>
                    </h2>
                    <div className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/30 dark:to-pink-950/30 rounded-lg p-6 border border-purple-200 dark:border-purple-800">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-2xl font-bold">{nextBooking.eventName}</h3>
                                <p className="text-gray-600 dark:text-gray-400 mt-1">
                                    📍 {nextBooking.eventLocation}
                                </p>
                            </div>
                            <span className="px-3 py-1 bg-purple-600 text-white rounded-full text-sm font-medium">
                                {nextBooking.status}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="text-gray-500 dark:text-gray-400">Date & Time</p>
                                <p className="font-semibold mt-1">
                                    {new Date(nextBooking.startDateTime).toLocaleDateString('en-US', {
                                        weekday: 'long',
                                        year: 'numeric',
                                        month: 'long',
                                        day: 'numeric',
                                    })}
                                </p>
                                <p className="text-purple-600 dark:text-purple-400 font-medium">
                                    {new Date(nextBooking.startDateTime).toLocaleTimeString('en-US', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}{' '}
                                    -{' '}
                                    {new Date(nextBooking.endDateTime).toLocaleTimeString('en-US', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}
                                </p>
                            </div>
                            {nextBooking.description && (
                                <div>
                                    <p className="text-gray-500 dark:text-gray-400">Details</p>
                                    <p className="mt-1">{nextBooking.description}</p>
                                </div>
                            )}
                        </div>
                    </div>
                </section>
            ) : (
                <section className="lp-card p-6 text-center">
                    <div className="text-6xl mb-4">📅</div>
                    <h3 className="text-xl font-semibold mb-2">No Upcoming Bookings</h3>
                    <p className="text-gray-600 dark:text-gray-400">
                        Your schedule is clear. New bookings will appear here.
                    </p>
                </section>
            )}

            {/* Quick Actions */}
            <section className="grid gap-6 md:grid-cols-2">
                <Card title="My Schedule" href="#">
                    View all your upcoming and past bookings in one place.
                </Card>
                <Card title="Messages" href="#">
                    Check messages from your management team.
                </Card>
                <Card title="Profile & Bio" href="#">
                    Keep your profile updated with latest skills and availability.
                </Card>
                <Card title="Requirements" href="#">
                    Manage your technical requirements, rider, and preferences.
                </Card>
            </section>
        </div>
    );
}
