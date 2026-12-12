import { afterAll, describe, expect, it } from "vitest";
import * as shared from "@purza/shared";
import { buildCatalog, normAlias } from "@purza/core";
import { ORGS, REQUEST_STATES } from "../../../mocks/fixtures";
import { getSql } from "../client";

const sql = getSql();
afterAll(() => sql.end());

/** Runs `fn` in a transaction that is always rolled back. */
async function rolledBack(fn: (tx: typeof sql) => Promise<void>) {
  await sql
    .begin(async (tx) => {
      await fn(tx as unknown as typeof sql);
      throw new Error("__rollback__");
    })
    .catch((e: Error) => {
      if (e.message !== "__rollback__") throw e;
    });
}

describe("enums match the contract", () => {
  const pairs: [string, readonly string[]][] = [
    ["part_family", shared.PartFamily.options],
    ["equiv_tier", shared.EquivTier.options],
    ["org_type", shared.OrgType.options],
    ["stock_source", shared.StockSource.options],
    ["stock_unit", shared.StockUnit.options],
    ["urgency", shared.Urgency.options],
    ["request_status", shared.RequestStatus.options],
    ["candidate_reply", shared.CandidateReply.options],
    ["part_condition", shared.PartCondition.options],
    ["offer_status", shared.OfferStatus.options],
    ["fulfilment_mode", shared.FulfilmentMode.options],
    ["fulfilment_status", shared.FulfilmentStatus.options],
    ["contact_channel", shared.OrgRevealed.shape.contactVia.options],
  ];
  it.each(pairs)("%s", async (name, values) => {
    const rows = await sql`select unnest(enum_range(null::${sql.unsafe(name)}))::text as v`;
    expect(rows.map((r) => r.v)).toEqual([...values]);
  });
});

describe("seed is complete and idempotent (exact counts mean no duplicates)", () => {
  it("has exactly the catalogue, orgs and demo requests", async () => {
    const catalog = buildCatalog();
    const [c] = await sql`
      select (select count(*) from clusters)::int as clusters, (select count(*) from parts)::int as parts,
             (select count(*) from part_aliases)::int as aliases, (select count(*) from part_xref)::int as xrefs,
             (select count(*) from orgs)::int as orgs, (select count(*) from requests where is_demo)::int as requests,
             (select count(*) from orgs where not is_demo)::int as real_orgs`;
    expect(c).toEqual({
      clusters: 3,
      parts: catalog.parts.length,
      aliases: catalog.aliases.length,
      xrefs: catalog.xrefs.length,
      orgs: ORGS.length,
      requests: REQUEST_STATES.length,
      real_orgs: 0,
    });
  });

  it("computes alias_norm exactly like normAlias()", async () => {
    const rows = await sql`select alias, alias_norm from part_aliases`;
    for (const r of rows) expect(r.alias_norm, r.alias).toBe(normAlias(r.alias));
  });

  it("places every clustered org inside its cluster outline", async () => {
    const outside = await sql`
      select o.id from orgs o join clusters c on c.id = o.cluster_id
      where not st_covers(c.polygon, o.geo)`;
    expect(outside).toEqual([]);
  });
});

describe("integrity rules", () => {
  it("refuses to publish low-confidence inventory without review", async () => {
    await expect(
      rolledBack(async (tx) => {
        await tx`update inventory set published = true where id = 'inv_demo_09'`;
      }),
    ).rejects.toThrow(/inventory_publish_needs_confidence/);
  });

  it("allows at most one accepted offer per request", async () => {
    await expect(
      rolledBack(async (tx) => {
        await tx`update offers set status = 'accepted' where request_id = 'req_hingna_001'`;
      }),
    ).rejects.toThrow(/offers_one_accepted/);
  });

  it("keeps a single meaning per alias key", async () => {
    await expect(
      rolledBack(async (tx) => {
        await tx`insert into part_aliases (part_id, alias) values ('part_6205_zz', '6205 2RS')`;
      }),
    ).rejects.toThrow(/duplicate key/);
  });
});

describe("row-level security and masking", () => {
  async function asRole(role: "anon" | "authenticated", fn: (tx: typeof sql) => Promise<void>) {
    await rolledBack(async (tx) => {
      await tx`select set_config('role', ${role}, true)`;
      await fn(tx);
    });
  }

  it("anon reads no base rows of orgs, requests, offers or inventory", async () => {
    await asRole("anon", async (tx) => {
      for (const t of [
        "orgs",
        "requests",
        "offers",
        "inventory",
        "request_candidates",
        "fulfilments",
      ]) {
        const [r] = await tx`select count(*)::int as n from ${tx(t)}`;
        expect(r!.n, t).toBe(0);
      }
    });
  });

  it("anon reads the masked directory, which has no identifying columns", async () => {
    await asRole("anon", async (tx) => {
      const rows = await tx`select * from v_orgs_masked`;
      expect(rows).toHaveLength(ORGS.length);
      expect(Object.keys(rows[0]!)).not.toEqual(expect.arrayContaining(["name"]));
      for (const col of ["name", "address_label", "gstin", "phone_hash", "geo"]) {
        expect(Object.keys(rows[0]!)).not.toContain(col);
      }
    });
  });

  it("anon cannot read v_offers_masked at all, but can read the parts catalogue", async () => {
    await expect(
      asRole("anon", async (tx) => void (await tx`select 1 from v_offers_masked`)),
    ).rejects.toThrow(/permission denied/);
    await asRole("anon", async (tx) => {
      const [r] = await tx`select count(*)::int as n from parts`;
      expect(r!.n).toBeGreaterThan(0);
    });
  });

  it("v_offers_masked reveals identity only on the accepted offer", async () => {
    const rows = await sql`select status, org_name from v_offers_masked`;
    for (const r of rows) expect(r.org_name === null, r.status).toBe(r.status !== "accepted");
  });
});
