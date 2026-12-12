"use client";

import { useState, useMemo } from "react";
import { Button, Card } from "@repo/ui";
import { ExpenseForm } from "./expense-form";
import { ExpenseList } from "./expense-list";
import type { Expense } from "./types";
import { useSearch } from "@/components/search-context";

export function FinancePreview() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { query } = useSearch();

  // Filter expenses based on search query
  const filteredExpenses = useMemo(() => {
    if (!query.trim()) return expenses;

    const lowerQuery = query.toLowerCase();
    return expenses.filter((expense) => {
      return (
        expense.vendor.toLowerCase().includes(lowerQuery) ||
        expense.category.toLowerCase().includes(lowerQuery) ||
        expense.description.toLowerCase().includes(lowerQuery)
      );
    });
  }, [expenses, query]);

  const handleAddExpense = (data: Record<string, unknown>) => {
    const newExpense: Expense = {
      id: Math.random().toString(36).substring(7),
      category: data.category as Expense["category"],
      vendor: data.vendor as string,
      amount: Number(data.amount),
      date: data.date as string,
      description: data.description as string,
      createdAt: new Date().toISOString(),
    };

    setExpenses([newExpense, ...expenses]);
    setIsModalOpen(false);
  };

  return (
    <div>

      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Finance Dashboard</h1>
        <Button onClick={() => setIsModalOpen(true)}>Add Expense</Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card title="Total Expenses">
          <div className="text-3xl font-bold mt-2">
            ${expenses.reduce((sum, e) => sum + e.amount, 0).toFixed(2)}
          </div>
          <div className="text-sm opacity-70 mt-1">
            {expenses.length} transactions
          </div>
        </Card>

        <Card title="Pending Items">
          <div className="text-3xl font-bold mt-2">0</div>
          <div className="text-sm opacity-70 mt-1">
            All caught up
          </div>
        </Card>

        <Card title="Budget Status">
          <div className="text-3xl font-bold mt-2">–</div>
          <div className="text-sm opacity-70 mt-1">
            Budgets arrive with the finance API
          </div>
        </Card>
      </div>

      <section className="lp-card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold">Recent Expenses</h2>
        </div>
        <ExpenseList expenses={filteredExpenses} />
      </section>

      <ExpenseForm
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleAddExpense}
      />
    </div>
  );
}
