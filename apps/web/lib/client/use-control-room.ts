"use client";

import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CHANNELS,
  type KpiWindow,
  type ListRequestsResponse,
  type PurzaEvent,
  type RequestState,
  type Ring,
  type SimScenarioId,
} from "@purza/shared";
import { fetchKpis, fetchOrgs, fetchRequests, runSimScenario } from "./api";
import { applyControlRoomListEvent, reduceRequestState, subscribePurzaChannel } from "./stream";

export interface UseControlRoomOptions {
  window?: KpiWindow;
  cluster?: string;
  limit?: number;
}

export function useControlRoom(options: UseControlRoomOptions = {}) {
  const windowKey = options.window ?? "24h";
  const cluster = options.cluster;
  const limit = options.limit ?? 20;
  const queryClient = useQueryClient();

  const [ringByRequest, setRingByRequest] = useState<Record<string, Ring>>({});
  const [lastEvent, setLastEvent] = useState<PurzaEvent | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const syncOnline = () => setIsOffline(!window.navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  const requestsQuery = useQuery({
    queryKey: ["requests", limit],
    queryFn: () => fetchRequests({ limit }),
    refetchInterval: process.env.NEXT_PUBLIC_USE_MOCKS === "1" ? false : 3000,
  });

  const orgsQuery = useQuery({
    queryKey: ["orgs", cluster ?? "all"],
    queryFn: () => fetchOrgs(cluster),
  });

  const kpisQuery = useQuery({
    queryKey: ["kpis", windowKey],
    queryFn: () => fetchKpis(windowKey),
    refetchInterval: process.env.NEXT_PUBLIC_USE_MOCKS === "1" ? false : 6000,
  });

  useEffect(() => {
    return subscribePurzaChannel(CHANNELS.controlRoom, (event) => {
      setLastEvent(event);

      if (event.type === "kpi.updated") {
        // A snapshot for another window must not overwrite (and relabel) the one on screen.
        if (event.payload.window === windowKey) {
          queryClient.setQueryData(["kpis", windowKey], event.payload);
        }
        return;
      }

      if (event.type === "ring.escalated") {
        setRingByRequest((prev) => ({
          ...prev,
          [event.payload.requestId]: event.payload.ring,
        }));
      }

      queryClient.setQueryData<ListRequestsResponse>(["requests", limit], (prev) => {
        if (!prev) return prev;
        return { requests: applyControlRoomListEvent(prev.requests, event).slice(0, limit) };
      });

      queryClient.setQueryData<RequestState | undefined>(["request", event.requestId], (prev) =>
        reduceRequestState(prev, event),
      );
    });
  }, [limit, queryClient, windowKey]);

  const runDemo = useCallback(
    async (scenario: SimScenarioId = "hingna-bearing", speed = 1) => {
      const run = await runSimScenario(scenario, speed);
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      return run;
    },
    [queryClient],
  );

  const resetDemo = useCallback(async () => {
    if (process.env.NEXT_PUBLIC_USE_MOCKS === "1") {
      const { mockStream } = await import("@/mocks/stream");
      mockStream.reset();
    }
    setRingByRequest({});
    setLastEvent(null);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["requests"] }),
      queryClient.invalidateQueries({ queryKey: ["request"] }),
      queryClient.invalidateQueries({ queryKey: ["kpis"] }),
    ]);
  }, [queryClient]);

  return {
    requests: requestsQuery.data?.requests ?? [],
    clusters: orgsQuery.data?.clusters ?? [],
    orgs: orgsQuery.data?.orgs ?? [],
    kpis: kpisQuery.data ?? null,
    ringByRequest,
    lastEvent,
    isOffline,
    mode:
      kpisQuery.data?.metrics.ttfc.basis !== "measured"
        ? ("simulated" as const)
        : ("live" as const),
    isLoading: requestsQuery.isLoading || orgsQuery.isLoading,
    isError: requestsQuery.isError || orgsQuery.isError || kpisQuery.isError,
    error: requestsQuery.error ?? orgsQuery.error ?? kpisQuery.error ?? null,
    refetch: () => Promise.all([requestsQuery.refetch(), orgsQuery.refetch(), kpisQuery.refetch()]),
    runDemo,
    resetDemo,
  };
}
