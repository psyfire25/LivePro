import { createAuthMiddleware } from "@repo/auth/middleware";
import type { NextMiddleware } from "next/server";

const middleware = createAuthMiddleware({
  // Onboarding provisions workspace data through the API, so it needs a session too.
  publicRoutes: ["/sign-in(.*)", "/sign-up(.*)"],
}) as unknown as NextMiddleware;

export default middleware;
export const config = {
  matcher: [
    "/((?!.*\\..*|_next).*)",
    "/",
    "/(api)(.*)",
  ],
};
