import { loadConfig } from "../../src/config.js";
import { connectDb, databaseNameFor } from "../../src/db/client.js";
import { ensureIndexes } from "../../src/db/indexes.js";
import { createLogger } from "../../src/logger.js";
import { migrateCategoryIcons } from "./category-icons.js";

/**
 * Replaces category emoji with icons (issue #173, DESIGN 11.5). Without `--apply` it only counts
 * the categories it would change. Download a backup first.
 */
async function run(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  const apply = process.argv.includes("--apply");
  const dbName = databaseNameFor(config.NODE_ENV);
  const dbHandle = await connectDb(config.MONGODB_URI, dbName);
  try {
    // The new validator has to be in place first: the old one requires an emoji.
    if (apply) await ensureIndexes(dbHandle.db);
    const categories = await migrateCategoryIcons(dbHandle.db, { apply, now: new Date() });
    logger.info({ dbName, categories, apply }, apply ? "Converted categories" : "Dry run");
  } finally {
    await dbHandle.close();
  }
}

run().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
