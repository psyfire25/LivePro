"use client";

import { useState } from "react";
import type { Requirement } from "./types";

interface TalentRequirementsProps {
    requirements: {
        technical: Requirement[];
        rider: Requirement[];
        travel: Requirement[];
        accommodation: Requirement[];
        other: Requirement[];
    };
}

export function TalentRequirements({ requirements }: TalentRequirementsProps) {
    const [activeTab, setActiveTab] = useState<'technical' | 'rider' | 'travel' | 'accommodation' | 'other'>('technical');
    const [editMode, setEditMode] = useState(false);

    const tabs = [
        { id: 'technical' as const, label: 'Technical', icon: '🎛️' },
        { id: 'rider' as const, label: 'Rider', icon: '🍽️' },
        { id: 'travel' as const, label: 'Travel', icon: '✈️' },
        { id: 'accommodation' as const, label: 'Accommodation', icon: '🏨' },
        { id: 'other' as const, label: 'Other', icon: '📝' },
    ];

    const currentRequirements = requirements[activeTab];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold">My Requirements</h2>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">
                        Manage your technical requirements and preferences
                    </p>
                </div>
                <button
                    onClick={() => setEditMode(!editMode)}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-md transition-colors"
                >
                    {editMode ? 'Done Editing' : 'Edit Requirements'}
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-gray-200 dark:border-gray-800">
                {tabs.map((tab) => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-4 py-2 font-medium transition-colors border-b-2 ${activeTab === tab.id
                            ? 'border-purple-600 text-purple-600'
                            : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                            }`}
                    >
                        <span className="mr-2">{tab.icon}</span>
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Requirements List */}
            <div className="space-y-3">
                {currentRequirements.length === 0 ? (
                    <div className="lp-card p-8 text-center">
                        <p className="text-6xl mb-4">{tabs.find(t => t.id === activeTab)?.icon}</p>
                        <p className="text-gray-600 dark:text-gray-400">
                            No {activeTab} requirements added yet.
                        </p>
                        {editMode && (
                            <button className="mt-4 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-md transition-colors">
                                Add Requirement
                            </button>
                        )}
                    </div>
                ) : (
                    currentRequirements.map((req) => (
                        <div key={req.id} className="lp-card p-4">
                            <div className="flex justify-between items-start">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2">
                                        <h4 className="font-semibold">{req.title}</h4>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${req.priority === 'high'
                                                ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                                : req.priority === 'medium'
                                                    ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                                                    : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400'
                                                }`}
                                        >
                                            {req.priority}
                                        </span>
                                    </div>
                                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                        {req.description}
                                    </p>
                                </div>
                                {editMode && (
                                    <div className="flex gap-2 ml-4">
                                        <button className="px-3 py-1 text-sm text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded">
                                            Edit
                                        </button>
                                        <button className="px-3 py-1 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded">
                                            Remove
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {editMode && currentRequirements.length > 0 && (
                <button className="w-full px-4 py-2 bg-purple-100 dark:bg-purple-900/30 hover:bg-purple-200 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-300 rounded-md transition-colors font-medium">
                    + Add {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} Requirement
                </button>
            )}
        </div>
    );
}
