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
    try {
      return await fn(...args);
    } catch (err) {
      console.error(err);
      return apiError(500, "internal", "Internal error");
    }
  };
}

/** Maps a live-loop failure to its HTTP status. */
export const loopError = (e: { code: "not_found" | "conflict" | "validation"; message: string }) =>
  apiError({ not_found: 404, conflict: 409, validation: 400 }[e.code], e.code, e.message);

export const simEnabled = () => process.env.SIM_MODE === "1";
export const simDisabled = () =>
  apiError(403, "sim_disabled", "Simulation is off (set SIM_MODE=1)");

/** Reads a JSON body; undefined when it is not valid JSON. */
export const readJson = (request: Request) => request.json().catch(() => undefined);
