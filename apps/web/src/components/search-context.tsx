"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type Search = { query: string; setQuery: (q: string) => void };

const SearchContext = createContext<Search>({ query: "", setQuery: () => {} });

export function SearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  return <SearchContext.Provider value={{ query, setQuery }}>{children}</SearchContext.Provider>;
}

/** The text typed into the top-bar search box. */
export function useSearch() {
  return useContext(SearchContext);
}
