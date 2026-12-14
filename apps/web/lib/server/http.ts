import { beginRequest, endRequest, isDeadConnection, resetSql } from "@/lib/db/client";
import type { ApiError, ApiErrorCode } from "@purza/shared";
import type { z } from "zod";

/** The HTTP edge: every error leaves as an ApiError body with a matching status. */

export const json = <T>(body: T, status = 200) => Response.json(body, { status });

export const apiError = (status: number, code: ApiErrorCode, message: string, details?: unknown) =>
  json<ApiError>(
    { error: { code, message, ...(details === undefined ? {} : { details }) } },
    status,
  );

export const invalid = (error: z.ZodError) =>
  apiError(400, "validation", "Invalid request", error.issues);

/** Wraps a handler so unexpected throws become a 500 ApiError instead of an HTML error page. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    beginRequest();
    try {
      return await guarded(fn, args);
    } finally {
      endRequest();
    }
  };
}

/** A request that still stalls (a socket that died silently) fails instead of hanging. */
export const REQUEST_TIMEOUT_MS = 25_000;
class Stalled extends Error {
  code = "CONNECTION_STALLED";
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Stalled("Request stalled")), REQUEST_TIMEOUT_MS);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function guarded<A extends unknown[]>(
  fn: (...args: A) => Promise<Response>,
  args: A,
): Promise<Response> {
  try {
    return await withTimeout(fn(...args));
  } catch (first) {
    let err = first;
    // A connection that died while the function was frozen: reset the pool and retry reads once.
    // (A write's body is already consumed; the next request gets the fresh pool anyway.)
    if (isDeadConnection(err)) {
      await resetSql();
    }
    const req = args[0];
    if (isDeadConnection(err) && req instanceof Request && req.method === "GET") {
      try {
        return await withTimeout(fn(...args));
      } catch (again) {
        err = again;
      }
    }
    console.error(err);
    const code = String((err as { code?: string } | null)?.code ?? "");
    return apiError(500, "internal", code ? `Internal error (${code})` : "Internal error");
  }
}

/** Maps a live-loop failure to its HTTP status. */
export const loopError = (e: { code: "not_found" | "conflict" | "validation"; message: string }) =>
  apiError({ not_found: 404, conflict: 409, validation: 400 }[e.code], e.code, e.message);

export const simEnabled = () => process.env.SIM_MODE === "1";
export const simDisabled = () =>
  apiError(403, "sim_disabled", "Simulation is off (set SIM_MODE=1)");

/** Reads a JSON body; undefined when it is not valid JSON. */
export const readJson = (request: Request) => request.json().catch(() => undefined);
