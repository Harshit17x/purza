"use client";

import { useState } from "react";
import type { KpiMetric, Offer, PartRequest, RequestStatus } from "@purza/shared";
import { ArrowRight, Play, RotateCcw } from "lucide-react";
import {
  HINGNA_CANDIDATES,
  HINGNA_OFFERS,
  HINGNA_OFFERS_STATE,
  INGEST_PHOTO,
  REQUEST_STATES,
} from "@/mocks/fixtures";
import { useControlRoom } from "@/lib/client/use-control-room";
import { useRequestStream } from "@/lib/client/use-request-stream";
import { useLocale } from "@/lib/client/locale-provider";
import { AppShell } from "@/components/layout/app-shell";
import { Footer } from "@/components/layout/footer";
import {
  Button,
  ConditionBadge,
  CountUp,
  EmptyState,
  ErrorBanner,
  HonestyPill,
  LangToggle,
  OfflineBanner,
  PartCode,
  SafetyBanner,
  SkeletonCard,
  StatusChip,
  ThemeToggle,
  TierBadge,
  TrustMeter,
  type AnyStatus,
} from "@/components/ui";
import {
  BeforeAfterSlider,
  CandidateRow,
  KpiTile,
  LedgerReviewTable,
  OfferCard,
  PHasBar,
  RequestCard,
  StageTimeline,
  Stopwatch,
  UploadDropzone,
} from "@/components/purza";

const ALL_STATUSES: readonly AnyStatus[] = [
  "line_down",
  "parsing",
  "needs_info",
  "searching",
  "offers",
  "accepted",
  "fulfilling",
  "done",
  "failed",
  "have",
  "price",
  "dont_have",
  "no_reply",
];

const STAGE_OPTIONS: readonly RequestStatus[] = [
  "parsing",
  "needs_info",
  "searching",
  "offers",
  "accepted",
  "fulfilling",
  "done",
  "failed",
];

const SNAPSHOT_NOW = "2026-12-15T04:55:00Z";

const LONG_DEVANAGARI_REQUEST: PartRequest = {
  id: "req_dev_long_hi",
  buyerOrgId: "org_demo_01",
  raw: {
    kind: "voice",
    mediaUrl: "https://media.purza.test/mock/voice_long.ogg",
    text: "हिंगणा MIDC सेक्टर C मधील कन्व्हेयर रोलरचे ६२०५-२RS बेअरिंग तातडीने तुटले आहे; उत्पादन लाइन पूर्णपणे थांबली असून २ नग नवीन किंवा समतुल्य पुर्जे त्वरित हवे आहेत.",
  },
  parsed: {
    family: "ball_bearing",
    designation: "6205-2RS",
    dims: { bore: 25, od: 52, width: 15 },
    qty: 2,
    acceptsEquivalent: true,
    acceptsUsed: false,
  },
  urgency: "line_down",
  location: { clusterId: "hingna_midc", lat: 21.0907, lon: 78.9686 },
  confidence: 0.94,
  missingQuestions: [],
  status: "searching",
  createdAt: "2026-12-15T04:49:00Z",
};

const OFFER_NO_PRICE: Offer = {
  ...HINGNA_OFFERS[1]!,
  id: "off_partial_price",
  pricePaise: undefined,
};

const OFFER_REVEALED: Offer = {
  ...HINGNA_OFFERS[0]!,
  id: "off_revealed_demo",
  status: "accepted",
  orgRevealed: {
    name: "Demo Bearing House",
    addressLabel: "Plot C-14, Hingna MIDC",
    gstin: "27AAAAA0000A1Z5",
    contactVia: "whatsapp",
  },
};

const EMPTY_KPI_METRIC: KpiMetric = {
  label: "Time to first confirmed offer (median)",
  value: null,
  unit: "sec",
  basis: "measured",
  n: 0,
  target: 600,
  series: [],
};

export function ComponentsGallery() {
  const { t } = useLocale();
  const controlRoom = useControlRoom();
  const reqStream = useRequestStream("req_hingna_001");

  const [timelineStatus, setTimelineStatus] = useState<RequestStatus>("offers");
  const [countTarget, setCountTarget] = useState(40_000);
  const [dropError, setDropError] = useState<string | null>(null);
  const [commitSummary, setCommitSummary] = useState<string | null>(null);
  const [acceptedPreviewId, setAcceptedPreviewId] = useState<string | null>(null);

  const parsingRequest = REQUEST_STATES.find((s) => s.request.status === "parsing")?.request;
  const needsInfoRequest = REQUEST_STATES.find((s) => s.request.status === "needs_info")?.request;
  const offersRequest = HINGNA_OFFERS_STATE.request;

  return (
    <div className="min-h-dvh bg-canvas text-fg">
      {/* Live AppShell preview header */}
      <AppShell
        isOffline={false}
        topBarRight={
          <div className="hidden items-center gap-2 md:flex">
            <HonestyPill basis={controlRoom.mode === "simulated" ? "simulated" : "measured"} />
            <span className="type-mono text-xs text-fg-muted">
              {controlRoom.requests.length} req · {controlRoom.orgs.length} orgs
            </span>
          </div>
        }
        leftRail={
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="type-small uppercase tracking-wider text-fg-muted">
                AppShell Left Rail
              </h2>
              <span className="type-mono text-[11px] text-fg-muted">
                {controlRoom.requests.length} items
              </span>
            </div>
            {controlRoom.isLoading ? (
              <SkeletonCard />
            ) : (
              controlRoom.requests
                .slice(0, 2)
                .map((r) => (
                  <RequestCard
                    key={r.id}
                    request={r}
                    selected={r.id === "req_hingna_001"}
                    nowIso={SNAPSHOT_NOW}
                  />
                ))
            )}
          </div>
        }
        rightRail={
          <div className="space-y-3">
            <h2 className="type-small uppercase tracking-wider text-fg-muted">
              AppShell Right Rail
            </h2>
            {reqStream.candidates[0] && <CandidateRow candidate={reqStream.candidates[0]} />}
            {reqStream.offers[0] && <OfferCard offer={reqStream.offers[0]} isBest />}
          </div>
        }
        bottomStrip={
          <div className="purza-card flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
            <span className="text-fg-secondary">
              TanStack Query + Stream Hooks:{" "}
              <span className="type-mono text-fg">useControlRoom()</span> &amp;{" "}
              <span className="type-mono text-fg">useRequestStream()</span>
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Play className="h-3.5 w-3.5" strokeWidth={1.5} />}
                onClick={() => void controlRoom.runDemo("hingna-bearing", 4)}
              >
                Ping Stream
              </Button>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />}
                onClick={() => void controlRoom.resetDemo()}
              >
                Reset
              </Button>
            </div>
          </div>
        }
      >
        <div className="purza-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="type-mono text-xs uppercase tracking-widest text-amber-400">
                /_dev/components · Phase 1 Foundations
              </p>
              <h1 className="type-h1 mt-1 text-fg">Purza Component Story Gallery</h1>
              <p className="mt-2 max-w-2xl text-sm text-fg-secondary">
                All §6 non-map, non-3D UI components plus required loading, empty, error, offline,
                partial-data, and long Devanagari states.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <LangToggle />
              <ThemeToggle />
            </div>
          </div>
        </div>

        {/* 1. Buttons & Badges */}
        <section aria-labelledby="sec-primitives" className="space-y-4">
          <h2 id="sec-primitives" className="type-h2 text-fg">
            01 · Primitives, Statuses &amp; Toggles
          </h2>

          <div className="purza-card space-y-5 p-5">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="primary"
                rightIcon={<ArrowRight className="h-4 w-4" strokeWidth={1.5} />}
              >
                {t.hero.ctaPrimary}
              </Button>
              <Button variant="secondary">Secondary Ink</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="teal">Accept Offer</Button>
              <Button variant="danger">Escalate / Stop</Button>
              <Button variant="secondary" loading>
                Sending
              </Button>
              <Button variant="secondary" disabled>
                Disabled
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
              <HonestyPill basis="measured" />
              <HonestyPill basis="simulated" />
              <HonestyPill basis="target" />
              <PartCode code="6205-2RS" dims={{ bore: 25, od: 52, width: 15 }} />
              <PartCode code="35x52x7" size="sm" />
              <TierBadge tier="exact" />
              <TierBadge tier="interchangeable" />
              <TierBadge tier="substitute" />
              <ConditionBadge condition="new" />
              <ConditionBadge condition="surplus" />
              <ConditionBadge condition="used" />
              <ConditionBadge condition="refurb" />
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
              {ALL_STATUSES.map((st) => (
                <StatusChip key={st} status={st} />
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border-subtle pt-4">
              <TrustMeter trust={{ score: 0.94, fills: 12, gstVerified: true }} />
              <TrustMeter trust={{ score: 0.72, fills: 1, gstVerified: false }} compact />
              <div className="flex items-center gap-3">
                <CountUp
                  value={countTarget}
                  format={(n) => `₹${Math.round(n).toLocaleString("en-IN")}/hr`}
                  className="text-lg text-fg-amber"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setCountTarget((v) => (v === 40_000 ? 65_000 : 40_000))}
                >
                  Animate CountUp
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Pipeline Timeline & Stopwatch */}
        <section aria-labelledby="sec-timeline" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="sec-timeline" className="type-h2 text-fg">
              02 · StageTimeline &amp; Stopwatch
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Stopwatch
                startedAt="2026-12-15T04:47:18Z"
                nowIso={SNAPSHOT_NOW}
                label="Elapsed"
                basis="simulated"
                size="lg"
              />
              <Stopwatch
                startedAt="2026-12-15T04:40:00Z"
                stoppedAt="2026-12-15T04:46:12Z"
                label="Delivered"
                basis="measured"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STAGE_OPTIONS.map((st) => (
              <Button
                key={st}
                size="sm"
                variant={timelineStatus === st ? "primary" : "secondary"}
                onClick={() => setTimelineStatus(st)}
              >
                {st}
              </Button>
            ))}
          </div>

          <StageTimeline status={timelineStatus} />
        </section>

        {/* 3. Candidates, Offers & Requests */}
        <section aria-labelledby="sec-domain" className="space-y-4">
          <h2 id="sec-domain" className="type-h2 text-fg">
            03 · RequestCard, CandidateRow &amp; OfferCard States
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            {offersRequest && (
              <RequestCard request={offersRequest} nowIso={SNAPSHOT_NOW} selected />
            )}
            {needsInfoRequest && <RequestCard request={needsInfoRequest} nowIso={SNAPSHOT_NOW} />}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {HINGNA_CANDIDATES[0] && <CandidateRow candidate={HINGNA_CANDIDATES[0]} />}
            {HINGNA_CANDIDATES[3] && <CandidateRow candidate={HINGNA_CANDIDATES[3]} />}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {HINGNA_OFFERS[0] && (
              <OfferCard
                offer={
                  acceptedPreviewId === HINGNA_OFFERS[0].id ? OFFER_REVEALED : HINGNA_OFFERS[0]
                }
                isBest
                onAccept={(id) => setAcceptedPreviewId(id)}
              />
            )}
            <OfferCard offer={OFFER_REVEALED} />
            <OfferCard offer={OFFER_NO_PRICE} />
            {HINGNA_OFFERS[2] && <OfferCard offer={{ ...HINGNA_OFFERS[2], status: "released" }} />}
          </div>
        </section>

        {/* 4. Messy Data Ingestion & KPI Empty Structure */}
        <section aria-labelledby="sec-ingest" className="space-y-4">
          <h2 id="sec-ingest" className="type-h2 text-fg">
            04 · Ingestion, Before/After &amp; Structural KpiTile
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <UploadDropzone
              error={dropError}
              onFileSelected={() => setDropError(null)}
              onClear={() => setDropError(null)}
            />
            <UploadDropzone scanning label="Scanning register photo" onFileSelected={() => {}} />
          </div>

          <div>
            <Button
              size="sm"
              variant="danger"
              onClick={() =>
                setDropError((prev) =>
                  prev ? null : "Unsupported format: upload JPG, PNG, or CSV.",
                )
              }
            >
              {dropError ? "Clear upload error" : "Preview upload error"}
            </Button>
          </div>

          <div className="space-y-3">
            <LedgerReviewTable
              preview={INGEST_PHOTO}
              onCommit={(rows) =>
                setCommitSummary(
                  `Ready to commit ${rows.filter((r) => r.accept).length} of ${rows.length} rows`,
                )
              }
            />
            {commitSummary && (
              <p className="type-mono text-xs text-fg-teal" role="status">
                {commitSummary}
              </p>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <BeforeAfterSlider
                before={
                  <div className="space-y-1.5 type-mono text-xs text-fg-secondary">
                    <p>6205 2RS — 4 nos</p>
                    <p className="text-orange-400">63?0 ZZ — 2 (smudged)</p>
                    <p>seal 35 52 ? — 6</p>
                  </div>
                }
                after={
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-2">
                      <PartCode code="6205-2RS" size="sm" />
                      <span className="text-fg-teal">93% · Ready</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <PartCode code="6310-ZZ" size="sm" />
                      <span className="text-orange-400">55% · Tap to confirm</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <PartCode code="35x52x?" size="sm" />
                      <span className="text-orange-400">42% · Width missing</span>
                    </div>
                  </div>
                }
              />
            </div>

            <KpiTile metric={EMPTY_KPI_METRIC} />
          </div>
        </section>

        {/* 5. Required Screen States (§5.5) */}
        <section aria-labelledby="sec-states" className="space-y-4">
          <h2 id="sec-states" className="type-h2 text-fg">
            05 · Required Screen States (§5.5)
          </h2>

          <div className="overflow-hidden rounded-[var(--radius-card)] border border-border-subtle">
            <OfflineBanner />
          </div>

          <SafetyBanner />

          <ErrorBanner
            message="Could not reach supplier gateway. Check connection and retry."
            onRetry={() => void controlRoom.refetch()}
          />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <SkeletonCard />
            <EmptyState
              description="Send a WhatsApp message or trigger the scripted Hingna scenario."
              onAction={() => void controlRoom.runDemo("hingna-bearing", 4)}
            />
            <div className="space-y-3">
              <div className="purza-card p-4">
                <p className="mb-2 text-xs font-medium text-fg-muted">
                  Partial data · Unknown P(has)
                </p>
                <PHasBar pHas={null} />
              </div>
              {parsingRequest && <RequestCard request={parsingRequest} nowIso={SNAPSHOT_NOW} />}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <RequestCard request={LONG_DEVANAGARI_REQUEST} nowIso={SNAPSHOT_NOW} />
            <div className="purza-card space-y-2 p-4">
              <span className="type-mono text-xs text-fg-muted">Long Devanagari Copy Check</span>
              <p className="type-devanagari text-fg">{t.hero.headline}</p>
              <p className="type-devanagari text-sm text-fg-secondary">{t.hero.sub}</p>
            </div>
          </div>
        </section>
      </AppShell>

      <Footer />
    </div>
  );
}
