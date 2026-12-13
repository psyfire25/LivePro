"use client";

import type { MenuItem, MenuItemInput, StockItem } from "@livepro/core";
import { parseMoney } from "@livepro/core";
import { Button, Input } from "@repo/ui";
import { useState } from "react";
import { Empty, ErrorNote, Field, Loading, Section, Select } from "@/components/page";
import { RequireRole } from "@/modules/traders/require-role";
import { useTraders } from "@/modules/traders/context";
import { useAsync } from "@/lib/use-async";

export default function MenuPage() {
  return (
    <RequireRole min="MANAGER">
      <MenuEditor />
    </RequireRole>
  );
}

function MenuEditor() {
  const { t, money } = useTraders();
  const data = useAsync(async () => {
    const [menu, stock] = await Promise.all([t.menu(), t.stock()]);
    return { ...menu, stock };
  }, [t]);
  const [error, setError] = useState<string>();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [newCategory, setNewCategory] = useState("");

  const act = async (fn: () => Promise<unknown>) => {
    setError(undefined);
    try {
      await fn();
      await data.reload();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    }
  };

  if (data.error) return <ErrorNote error={data.error} />;
  if (!data.data) return <Loading />;
  const { categories, items, stock } = data.data;
  const groups = [
    ...categories.map((c) => ({ id: c.id as string | null, name: c.name, items: items.filter((i) => i.categoryId === c.id) })),
    { id: null, name: "No category", items: items.filter((i) => !i.categoryId) },
  ].filter((g) => g.id !== null || g.items.length > 0);

  const save = (id: string | null) => async (input: MenuItemInput) => {
    const ok = await act(() => (id ? t.updateItem(id, input) : t.createItem(input)));
    if (ok) setEditing(null);
  };

  return (
    <>
      <ErrorNote error={error} />
      <Section title="Categories">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((c) => (
            <span key={c.id} className="flex items-center gap-1 rounded-full border border-[var(--lp-border)] px-3 py-1 text-sm">
              {c.name}
              <button
                aria-label={`Rename ${c.name}`}
                className="opacity-50 hover:opacity-100"
                onClick={() => {
                  const name = window.prompt("Rename category", c.name)?.trim();
                  if (name && name !== c.name) void act(() => t.updateCategory(c.id, { name }));
                }}
              >
                ✎
              </button>
              <button
                aria-label={`Delete ${c.name}`}
                className="opacity-50 hover:opacity-100"
                onClick={() => window.confirm(`Delete ${c.name}? Its items stay on the menu without a category.`) && act(() => t.deleteCategory(c.id))}
              >
                ×
              </button>
            </span>
          ))}
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (newCategory.trim() && (await act(() => t.createCategory(newCategory.trim(), categories.length)))) setNewCategory("");
            }}
          >
            <Input className="w-44" placeholder="New category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
            <Button type="submit" variant="outline">Add</Button>
          </form>
        </div>
      </Section>

      <div className="mb-4 flex justify-end">
        {editing !== "new" && <Button onClick={() => setEditing("new")}>Add menu item</Button>}
      </div>
      {editing === "new" && <ItemForm categories={categories} stock={stock} onSave={save(null)} onCancel={() => setEditing(null)} />}

      {items.length === 0 && editing !== "new" && <Empty>No menu items yet.</Empty>}
      {groups.map((g) => (
        <Section key={g.id ?? "none"} title={g.name}>
          {g.items.length === 0 ? (
            <p className="text-sm opacity-60">Nothing in this category.</p>
          ) : (
            <ul className="divide-y divide-[var(--lp-border)]">
              {g.items.map((i) =>
                editing === i.id ? (
                  <li key={i.id} className="py-3">
                    <ItemForm item={i} categories={categories} stock={stock} onSave={save(i.id)} onCancel={() => setEditing(null)} />
                  </li>
                ) : (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                    <div className="min-w-40 flex-1">
                      <div className="font-medium">{i.name}</div>
                      <div className="text-xs opacity-60">
                        {i.ingredients.length
                          ? i.ingredients.map((x) => `${x.quantity}${!x.stockItem.unit || x.stockItem.unit === "each" ? " ×" : ` ${x.stockItem.unit}`} ${x.stockItem.name}`).join(", ")
                          : "No recipe: sales won't take stock"}
                        {i.allergens.length ? ` · Allergens: ${i.allergens.join(", ")}` : ""}
                      </div>
                    </div>
                    <span className="tabular-nums">{money(i.priceMinor)}</span>
                    <label className="flex items-center gap-1">
                      <input type="checkbox" checked={i.available} onChange={(e) => act(() => t.updateItem(i.id, { available: e.target.checked }))} />
                      On sale
                    </label>
                    <button className="underline" onClick={() => setEditing(i.id)}>Edit</button>
                    <button
                      className="text-red-600 hover:underline"
                      onClick={() => window.confirm(`Delete ${i.name}? Past orders keep its name and price.`) && act(() => t.deleteItem(i.id))}
                    >
                      Delete
                    </button>
                  </li>
                ),
              )}
            </ul>
          )}
        </Section>
      ))}
    </>
  );
}

function ItemForm({ item, categories, stock, onSave, onCancel }: {
  item?: MenuItem;
  categories: { id: string; name: string }[];
  stock: StockItem[];
  onSave: (input: MenuItemInput) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState({
    name: item?.name ?? "",
    price: item ? (item.priceMinor / 100).toFixed(2) : "",
    description: item?.description ?? "",
    categoryId: item?.categoryId ?? "",
    allergens: item?.allergens.join(", ") ?? "",
  });
  const [recipe, setRecipe] = useState(
    item?.ingredients.map((x) => ({ stockItemId: x.stockItemId, quantity: String(x.quantity) })) ?? [],
  );
  const [error, setError] = useState<string>();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  return (
    <form
      className="lp-card mb-4 grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const priceMinor = parseMoney(f.price);
        if (!f.name.trim()) return setError("Give the item a name.");
        if (priceMinor === null) return setError("Price should look like 8.50.");
        const ingredients = recipe
          .filter((r) => r.stockItemId)
          .map((r) => ({ stockItemId: r.stockItemId, quantity: Number(r.quantity) }));
        if (ingredients.some((r) => !(r.quantity > 0))) return setError("Each ingredient needs an amount above zero.");
        onSave({
          name: f.name.trim(),
          priceMinor,
          description: f.description.trim() || undefined,
          categoryId: f.categoryId || null,
          allergens: f.allergens.split(",").map((a) => a.trim()).filter(Boolean),
          ingredients,
        });
      }}
    >
      <div className="sm:col-span-2"><ErrorNote error={error} /></div>
      <Field label="Name"><Input value={f.name} onChange={set("name")} autoFocus /></Field>
      <Field label="Price"><Input inputMode="decimal" value={f.price} onChange={set("price")} placeholder="8.50" /></Field>
      <Field label="Category">
        <Select value={f.categoryId} onChange={set("categoryId")}>
          <option value="">No category</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Field>
      <Field label="Allergens (comma separated)"><Input value={f.allergens} onChange={set("allergens")} placeholder="gluten, milk" /></Field>
      <div className="sm:col-span-2">
        <Field label="Description"><Input value={f.description} onChange={set("description")} /></Field>
      </div>

      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-sm font-medium opacity-80">Recipe: stock used per item sold</legend>
        {stock.length === 0 && <p className="text-xs opacity-60">Add stock items on the Stock tab to build recipes.</p>}
        <div className="space-y-2">
          {recipe.map((r, i) => {
            const unit = stock.find((s) => s.id === r.stockItemId)?.unit;
            return (
              <div key={i} className="flex gap-2">
                <Select
                  aria-label="Stock item"
                  value={r.stockItemId}
                  onChange={(e) => setRecipe(recipe.map((x, j) => (j === i ? { ...x, stockItemId: e.target.value } : x)))}
                >
                  <option value="">Choose…</option>
                  {stock.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
                <Input
                  aria-label="Amount"
                  className="w-24"
                  inputMode="decimal"
                  value={r.quantity}
                  placeholder={unit ?? "amount"}
                  onChange={(e) => setRecipe(recipe.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))}
                />
                <span className="w-12 self-center text-xs opacity-60">{unit}</span>
                <button type="button" aria-label="Remove ingredient" onClick={() => setRecipe(recipe.filter((_, j) => j !== i))}>×</button>
              </div>
            );
          })}
        </div>
        {stock.length > 0 && (
          <button type="button" className="mt-2 text-sm underline" onClick={() => setRecipe([...recipe, { stockItemId: "", quantity: "1" }])}>
            Add ingredient
          </button>
        )}
      </fieldset>

      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit">{item ? "Save" : "Add item"}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
