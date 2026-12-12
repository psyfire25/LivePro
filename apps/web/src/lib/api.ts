"use client";

import { useAuth } from "@clerk/nextjs";
import { createApiClient, type ApiClient } from "@livepro/core";
import { useMemo } from "react";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";

/** Typed API client that signs every request with the current Clerk session. */
export function useApi(): ApiClient {
  const { getToken } = useAuth();
  return useMemo(() => createApiClient({ baseUrl: API_URL, getToken: () => getToken() }), [getToken]);
}
