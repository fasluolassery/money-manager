import { loadConfig } from "../src/config.js";
import { createAppContainer } from "../src/container.js";
import { connectDb, databaseNameFor } from "../src/db/client.js";
import { ensureIndexes } from "../src/db/indexes.js";
import { createLogger } from "../src/logger.js";
import { assertSafeToSeed } from "../src/seed/seed.domain.js";
import { findSeedUser } from "../src/seed/seed.repository.js";
import { seedDevData } from "../src/seed/seed.service.js";

/**
 * `pnpm seed:dev` (DESIGN 11.8): resets the development user's data and loads sample data.
 * Sign in to the app once first. With more than one user, choose one with
 * `pnpm seed:dev --email you@example.com`.
 */
function emailArgument(argv: readonly string[]): string | undefined {
  const index = argv.indexOf("--email");
  return index === -1 ? undefined : argv[index + 1];
}

async function run(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  const dbName = databaseNameFor(config.NODE_ENV);
  assertSafeToSeed({ nodeEnv: config.NODE_ENV, uri: config.MONGODB_URI, dbName });

  const dbHandle = await connectDb(config.MONGODB_URI, dbName);
  try {
    await ensureIndexes(dbHandle.db);
    const container = createAppContainer({ config, logger, dbHandle });
    const user = await findSeedUser(dbHandle.db, emailArgument(process.argv));
    if (user === null) {
      throw new Error(
        "No single user to seed. Sign in to the app once, or choose one with --email.",
      );
    }
    const count = await seedDevData(container.cradle, user);
    logger.info({ dbName, transactions: count }, "Seeded development data");
  } finally {
    await dbHandle.close();
  }
}

run().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
