"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CHANNELS, type PurzaEvent, type RequestState, type Ring } from "@purza/shared";
import { fetchRequestState } from "./api";
import { reduceRequestState, subscribePurzaChannel } from "./stream";

export function useRequestStream(requestId: string | null | undefined) {
  const queryClient = useQueryClient();
  const [escalatedRing, setEscalatedRing] = useState<Ring | null>(null);
  const [lastEvent, setLastEvent] = useState<PurzaEvent | null>(null);

  const query = useQuery({
    queryKey: ["request", requestId ?? ""],
    queryFn: () => fetchRequestState(requestId!),
    enabled: Boolean(requestId),
    refetchInterval: (q) =>
      process.env.NEXT_PUBLIC_USE_MOCKS === "1" ||
      ["done", "failed", "cancelled"].includes(q.state.data?.request.status ?? "")
        ? false
        : 2000,
    retry: 1,
  });

  useEffect(() => {
    setEscalatedRing(null);
    setLastEvent(null);
    if (!requestId) return;

    return subscribePurzaChannel(CHANNELS.request(requestId), (event) => {
      setLastEvent(event);
      if (event.type === "ring.escalated") {
        setEscalatedRing(event.payload.ring);
      }
      queryClient.setQueryData<RequestState | undefined>(["request", requestId], (prev) =>
        reduceRequestState(prev, event),
      );
    });
  }, [queryClient, requestId]);

  const currentRing: Ring | null = useMemo(() => {
    if (escalatedRing) return escalatedRing;
    const candidates = query.data?.candidates.filter((c) => c.pingedAt) ?? [];
    if (candidates.length === 0) return null;
    return candidates.reduce<Ring>((max, c) => (c.ring > max ? c.ring : max), 1);
  }, [escalatedRing, query.data?.candidates]);

  return {
    state: query.data ?? null,
    request: query.data?.request ?? null,
    candidates: query.data?.candidates ?? [],
    offers: query.data?.offers ?? [],
    fulfilment: query.data?.fulfilment ?? null,
    currentRing,
    lastEvent,
    updatedAt: query.dataUpdatedAt,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error ?? null,
    refetch: query.refetch,
  };
}
