import { connect } from "./db";
import { seedDemoRequests, seedInventory, seedMachines } from "./demo";
import { seedOrgs } from "./orgs";
import { seedCatalog, seedClusters } from "./reference";

/** pnpm db:seed: idempotent; safe to run any number of times. Everything runs in one transaction. */
const sql = connect();
try {
  const counts = await sql.begin(async (tx) => ({
    clusters: await seedClusters(tx),
    ...(await seedCatalog(tx)),
    orgs: await seedOrgs(tx),
    machines: await seedMachines(tx),
    inventory: await seedInventory(tx),
    ...(await seedDemoRequests(tx)),
  }));
  console.table(counts);
} finally {
  await sql.end();
}
