import { describe, expect, it } from "vitest";
import {
  EquivTier,
  Fulfilment,
  IngestPreview,
  KpiSnapshot,
  OrgDirectoryEntry,
  PartCondition,
  RequestState,
  RequestStatus,
  SignalKind,
  Cluster,
} from "@purza/shared";
import {
  CLUSTERS,
  emptyKpiSnapshot,
  FULFILMENT_WITH_TRACK,
  HINGNA_CANDIDATES,
  HINGNA_OFFERS,
  INGEST_CSV,
  INGEST_PHOTO,
  INGEST_TEXT,
  kpiSnapshot,
  ORGS,
  REQUEST_STATES,
} from "../fixtures";
import { haversineM, noisyOr, ringFor, roadDistanceM } from "../fixtures/geo";

const orgById = new Map(ORGS.map((o) => [o.id, o]));

describe("fixtures match the contract", () => {
  it.each(REQUEST_STATES.map((s) => [s.request.status, s] as const))(
    "RequestState (%s)",
    (_, s) => {
      const r = RequestState.safeParse(s);
      expect(r.success, JSON.stringify(r.error?.issues, null, 2)).toBe(true);
    },
  );

  it("orgs, clusters, fulfilment, KPIs, ingest previews", () => {
    for (const o of ORGS) OrgDirectoryEntry.parse(o);
    for (const c of CLUSTERS) Cluster.parse(c);
    Fulfilment.parse(FULFILMENT_WITH_TRACK);
    KpiSnapshot.parse(kpiSnapshot());
    KpiSnapshot.parse(emptyKpiSnapshot());
    for (const p of [INGEST_PHOTO, INGEST_CSV, INGEST_TEXT]) IngestPreview.parse(p);
  });
});

describe("Phase 0 checklist", () => {
  it("has exactly one request in each status", () => {
    expect(REQUEST_STATES.map((s) => s.request.status).sort()).toEqual(
      [...RequestStatus.options].sort(),
    );
  });

  it("has 8 candidates using every signal kind", () => {
    expect(HINGNA_CANDIDATES).toHaveLength(8);
    const signals = new Set(HINGNA_CANDIDATES.flatMap((c) => c.reasons.map((r) => r.signal)));
    expect([...signals].sort()).toEqual([...SignalKind.options].sort());
  });

  it("has 4 offers covering every tier and every condition", () => {
    expect(HINGNA_OFFERS).toHaveLength(4);
    expect(new Set(HINGNA_OFFERS.map((o) => o.partTier))).toEqual(new Set(EquivTier.options));
    expect(new Set(HINGNA_OFFERS.map((o) => o.condition))).toEqual(new Set(PartCondition.options));
  });

  it("has a fulfilment with a 20-point time-ordered track", () => {
    const track = FULFILMENT_WITH_TRACK.track;
    expect(track).toHaveLength(20);
    const times = track.map((p) => Date.parse(p.at));
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("has 40 demo orgs with unique ids, in all three clusters and outside them", () => {
    expect(ORGS).toHaveLength(40);
    expect(new Set(ORGS.map((o) => o.id)).size).toBe(40);
    expect(ORGS.every((o) => o.isDemo)).toBe(true);
    for (const c of CLUSTERS) expect(ORGS.some((o) => o.clusterId === c.id)).toBe(true);
    expect(ORGS.some((o) => o.clusterId === null)).toBe(true);
  });

  it("places clustered orgs within 6 km of their cluster centroid", () => {
    for (const o of ORGS.filter((x) => x.clusterId)) {
      const c = CLUSTERS.find((x) => x.id === o.clusterId)!;
      expect(haversineM(c.centroid, { lat: o.approxLat, lon: o.approxLon }), o.id).toBeLessThan(
        6_000,
      );
    }
  });
});

describe("fixtures are internally consistent", () => {
  it.each(REQUEST_STATES.map((s) => [s.request.id, s] as const))("%s", (_, s) => {
    const req = s.request;
    expect(orgById.has(req.buyerOrgId)).toBe(true);
    for (const c of s.candidates) {
      const org = orgById.get(c.orgId)!;
      expect(org, c.orgId).toBeDefined();
      expect(c.requestId).toBe(req.id);
      expect(c.orgMasked.type).toBe(org.type);
      expect(c.orgMasked.distanceM).toBe(
        roadDistanceM(req.location, { lat: org.approxLat, lon: org.approxLon }),
      );
      expect(c.ring).toBe(ringFor(req.location.clusterId, org.clusterId, c.orgMasked.distanceM));
      expect(c.pHas).toBe(noisyOr(c.reasons.map((r) => r.weight)));
      if (c.repliedAt) expect(Date.parse(c.repliedAt)).toBeGreaterThan(Date.parse(c.pingedAt!));
    }
    expect(s.candidates.map((c) => c.pHas)).toEqual(
      s.candidates.map((c) => c.pHas).sort((a, b) => b - a),
    );
    expect(s.offers.map((o) => o.score)).toEqual(
      s.offers.map((o) => o.score).sort((a, b) => b - a),
    );
    for (const o of s.offers) {
      expect(o.requestId).toBe(req.id);
      expect(o.trust).toEqual(orgById.get(o.orgId)!.trust);
      expect(
        s.candidates.some(
          (c) => c.orgId === o.orgId && (c.reply === "have" || c.reply === "price"),
        ),
      ).toBe(true);
    }
    const accepted = s.offers.filter((o) => o.status === "accepted");
    const shouldHaveAccepted = ["accepted", "fulfilling", "done"].includes(req.status);
    expect(accepted).toHaveLength(shouldHaveAccepted ? 1 : 0);
    if (s.fulfilment) expect(s.fulfilment.offerId).toBe(accepted[0]?.id);
    if (req.status === "fulfilling" || req.status === "done") expect(s.fulfilment).not.toBeNull();
    if (req.status === "done") expect(s.fulfilment?.status).toBe("delivered");
    if (req.status === "failed") {
      expect(new Set(s.candidates.map((c) => c.ring))).toEqual(new Set([1, 2, 3]));
      expect(s.candidates.every((c) => c.reply === "dont_have" || c.reply === "no_reply")).toBe(
        true,
      );
    }
  });
});
