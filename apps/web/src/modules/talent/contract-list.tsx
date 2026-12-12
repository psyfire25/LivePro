"use client";

import { Contract } from "./types";

interface ContractListProps {
    contracts: Contract[];
    onView?: (contract: Contract) => void;
}

export function ContractList({ contracts, onView }: ContractListProps) {
    if (contracts.length === 0) {
        return (
            <div className="text-center py-12 text-gray-500">
                <p>No contracts found.</p>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            {contracts.map((contract) => (
                <div
                    key={contract.id}
                    onClick={() => onView?.(contract)}
                    className={`lp-card p-4 space-y-3 ${onView ? 'cursor-pointer hover:shadow-lg' : ''
                        } transition-shadow`}
                >
                    <div className="flex justify-between items-start">
                        <div className="flex-1">
                            <h4 className="font-semibold text-lg">{contract.title}</h4>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                                {contract.talentName}
                            </p>
                        </div>
                        <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${contract.status === 'active'
                                    ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                    : contract.status === 'pending'
                                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                                        : contract.status === 'draft'
                                            ? 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400'
                                            : contract.status === 'completed'
                                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
                                                : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                }`}
                        >
                            {contract.status}
                        </span>
                    </div>

                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                        {contract.description}
                    </p>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                            <p className="text-gray-500 dark:text-gray-400">Start Date</p>
                            <p className="font-medium">
                                {new Date(contract.startDate).toLocaleDateString()}
                            </p>
                        </div>
                        <div>
                            <p className="text-gray-500 dark:text-gray-400">End Date</p>
                            <p className="font-medium">
                                {new Date(contract.endDate).toLocaleDateString()}
                            </p>
                        </div>
                        <div>
                            <p className="text-gray-500 dark:text-gray-400">Payment</p>
                            <p className="font-medium text-purple-600 dark:text-purple-400">
                                ${contract.paymentAmount.toLocaleString()}
                            </p>
                        </div>
                        <div>
                            <p className="text-gray-500 dark:text-gray-400">Signatures</p>
                            <p className="font-medium">
                                {contract.signedByTalent && contract.signedByManager ? (
                                    <span className="text-green-600 dark:text-green-400">✓ Both</span>
                                ) : contract.signedByManager ? (
                                    <span className="text-yellow-600 dark:text-yellow-400">⏳ Pending Talent</span>
                                ) : contract.signedByTalent ? (
                                    <span className="text-yellow-600 dark:text-yellow-400">⏳ Pending Manager</span>
                                ) : (
                                    <span className="text-gray-600 dark:text-gray-400">✗ Unsigned</span>
                                )}
                            </p>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
