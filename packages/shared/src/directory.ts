import { z } from "zod";
import { ClusterId, Id, Lat, Lon } from "./primitives";
import { OrgType, PartFamily, Trust } from "./schemas";

/** GET /api/orgs: the masked supplier directory and the pilot clusters. */

/** GET /api/orgs entry. Coordinates are jittered (~300 m) so a pin cannot identify a supplier. */
export const OrgDirectoryEntry = z.object({
  id: Id,
  type: OrgType,
  /** null for Ring-3 suppliers outside any pilot cluster. */
  clusterId: ClusterId.nullable(),
  areaLabel: z.string().min(1),
  approxLat: Lat,
  approxLon: Lon,
  families: z.array(PartFamily),
  trust: Trust,
  /** true unless a human confirmed the org is real (CLAUDE.md Phase 1). */
  isDemo: z.boolean(),
});
export type OrgDirectoryEntry = z.infer<typeof OrgDirectoryEntry>;

export const Cluster = z.object({
  id: ClusterId,
  name: z.string().min(1),
  centroid: z.object({ lat: Lat, lon: Lon }),
});
export type Cluster = z.infer<typeof Cluster>;
