import { setupServer } from "msw/node";
import { handlers } from "./handlers";

/** Node interceptor for Vitest and Playwright component tests. */
export const server = setupServer(...handlers);
