import type { ApiErrorCode } from "@purza/shared";

/** Core never throws; it returns Result. Only the HTTP edge turns a PurzaError into a response. */
export interface PurzaError {
  code: ApiErrorCode;
  message: string;
  cause?: unknown;
}

export type Result<T, E = PurzaError> = { ok: true; value: T } | { ok: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E = PurzaError>(error: E): Result<never, E> => ({ ok: false, error });
