"use client";

import type { Expense } from "./types";

type ExpenseListProps = {
    expenses: Expense[];
};

const categoryLabels: Record<string, string> = {
    talent: "Talent",
    production: "Production",
    staffing: "Staffing",
    venue: "Venue",
    marketing: "Marketing",
    other: "Other",
};

export function ExpenseList({ expenses }: ExpenseListProps) {
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
        }).format(amount);
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
        });
    };

    if (expenses.length === 0) {
        return (
            <div className="text-center py-12 text-gray-500">
                <p className="text-lg">No expenses recorded yet</p>
                <p className="text-sm mt-2">Click &quot;Add Expense&quot; to get started</p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full border-collapse">
                <thead>
                    <tr className="border-b border-black/10 dark:border-white/10">
                        <th className="text-left p-3 text-sm font-medium text-gray-500">
                            Category
                        </th>
                        <th className="text-left p-3 text-sm font-medium text-gray-500">
                            Vendor
                        </th>
                        <th className="text-left p-3 text-sm font-medium text-gray-500">
                            Description
                        </th>
                        <th className="text-right p-3 text-sm font-medium text-gray-500">
                            Amount
                        </th>
                        <th className="text-left p-3 text-sm font-medium text-gray-500">
                            Date
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {expenses.map((expense) => (
                        <tr
                            key={expense.id}
                            className="border-b border-black/5 dark:border-white/5 hover:bg-black/5 dark:hover:bg-white/5"
                        >
                            <td className="p-3">
                                <span className="inline-block px-2 py-1 text-xs font-medium rounded-full bg-black/10 dark:bg-white/10">
                                    {categoryLabels[expense.category] || expense.category}
                                </span>
                            </td>
                            <td className="p-3 font-medium">{expense.vendor}</td>
                            <td className="p-3 text-sm text-gray-600 dark:text-gray-400">
                                {expense.description}
                            </td>
                            <td className="p-3 text-right font-semibold">
                                {formatCurrency(expense.amount)}
                            </td>
                            <td className="p-3 text-sm text-gray-600 dark:text-gray-400">
                                {formatDate(expense.date)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
