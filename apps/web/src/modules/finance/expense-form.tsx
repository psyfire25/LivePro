"use client";

import { FormModal, Input } from "@repo/ui";


type ExpenseFormProps = {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: Record<string, unknown>) => void;
};

export function ExpenseForm({ isOpen, onClose, onSubmit }: ExpenseFormProps) {
    return (
        <FormModal
            isOpen={isOpen}
            onClose={onClose}
            title="Record Expense"
            onSubmit={onSubmit}
            submitText="Add Expense"
            size="lg"
        >
            <div className="space-y-4">
                <div>
                    <label
                        htmlFor="category"
                        className="block text-sm font-medium text-gray-500 mb-1"
                    >
                        Category
                    </label>
                    <select
                        id="category"
                        name="category"
                        required
                        className="w-full h-9 rounded-md border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 dark:focus-visible:ring-white/20"
                    >
                        <option value="">Select category...</option>
                        <option value="talent">Talent</option>
                        <option value="production">Production</option>
                        <option value="staffing">Staffing</option>
                        <option value="venue">Venue</option>
                        <option value="marketing">Marketing</option>
                        <option value="other">Other</option>
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="vendor"
                        className="block text-sm font-medium text-gray-500 mb-1"
                    >
                        Vendor
                    </label>
                    <Input
                        type="text"
                        id="vendor"
                        name="vendor"
                        placeholder="Vendor name"
                        required
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label
                            htmlFor="amount"
                            className="block text-sm font-medium text-gray-500 mb-1"
                        >
                            Amount
                        </label>
                        <Input
                            type="number"
                            id="amount"
                            name="amount"
                            placeholder="0.00"
                            step="0.01"
                            required
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="date"
                            className="block text-sm font-medium text-gray-500 mb-1"
                        >
                            Date
                        </label>
                        <Input type="date" id="date" name="date" required />
                    </div>
                </div>

                <div>
                    <label
                        htmlFor="description"
                        className="block text-sm font-medium text-gray-500 mb-1"
                    >
                        Description
                    </label>
                    <textarea
                        id="description"
                        name="description"
                        rows={3}
                        className="w-full rounded-md border border-black/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/20 dark:focus-visible:ring-white/20"
                        placeholder="Expense details..."
                        required
                    />
                </div>
            </div>
        </FormModal>
    );
}
