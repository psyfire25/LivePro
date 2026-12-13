"use client";

import { TalentProfile } from "./types";

interface TalentListProps {
    talents: TalentProfile[];
    onEdit?: (talent: TalentProfile) => void;
    onMessage?: (talent: TalentProfile) => void;
    onBook?: (talent: TalentProfile) => void;
}

export function TalentList({ talents, onEdit, onMessage, onBook }: TalentListProps) {
    if (talents.length === 0) {
        return (
            <div className="text-center py-12 text-gray-500">
                <p>No talent profiles found. Add your first talent to get started.</p>
            </div>
        );
    }

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {talents.map((talent) => (
                <div
                    key={talent.id}
                    className="lp-card p-6 space-y-4 hover:shadow-lg transition-shadow"
                >
                    <div className="flex items-start gap-4">
                        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex-shrink-0 flex items-center justify-center text-white text-2xl font-bold">
                            {talent.name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-lg truncate">{talent.name}</h3>
                            <p className="text-sm text-gray-600 dark:text-gray-400">{talent.specialty}</p>
                            <div className="mt-2">
                                <span
                                    className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${talent.status === 'available'
                                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                            : talent.status === 'booked'
                                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                                                : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400'
                                        }`}
                                >
                                    {talent.status.charAt(0).toUpperCase() + talent.status.slice(1)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2 text-sm">
                        <p className="text-gray-600 dark:text-gray-400 line-clamp-2">{talent.bio}</p>
                        <div className="flex flex-wrap gap-1">
                            {talent.skills.slice(0, 3).map((skill, idx) => (
                                <span
                                    key={idx}
                                    className="px-2 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-xs"
                                >
                                    {skill}
                                </span>
                            ))}
                            {talent.skills.length > 3 && (
                                <span className="px-2 py-0.5 text-xs text-gray-500">
                                    +{talent.skills.length - 3} more
                                </span>
                            )}
                        </div>
                        {talent.hourlyRate && (
                            <p className="font-semibold text-purple-600 dark:text-purple-400">
                                ${talent.hourlyRate}/hr
                            </p>
                        )}
                    </div>

                    <div className="flex gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                        {onEdit && (
                            <button
                                onClick={() => onEdit(talent)}
                                className="flex-1 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md text-sm font-medium transition-colors"
                            >
                                Edit
                            </button>
                        )}
                        {onMessage && (
                            <button
                                onClick={() => onMessage(talent)}
                                className="flex-1 px-3 py-1.5 bg-purple-100 dark:bg-purple-900/30 hover:bg-purple-200 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-300 rounded-md text-sm font-medium transition-colors"
                            >
                                Message
                            </button>
                        )}
                        {onBook && talent.status === 'available' && (
                            <button
                                onClick={() => onBook(talent)}
                                className="flex-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-md text-sm font-medium transition-colors"
                            >
                                Book
                            </button>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}
