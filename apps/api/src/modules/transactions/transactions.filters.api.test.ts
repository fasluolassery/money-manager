import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildObjectId, buildTransactionDocument } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import { defaultCategoryId, transactionRequests } from "../../test-support/transaction-requests.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const api = () => transactionRequests(ctx.app, ctx.config.APP_URL);
const transactions = () => ctx.db.db.collection("transactions");

type Row = {
  key: string;
  date: string;
  category: "food" | "transport";
  payee?: string;
  note?: string;
};

/** Fixture data: six transactions over three weeks in two categories, one in the Trash. */
const ROWS: Row[] = [
  { key: "swiggy", date: "2026-11-02", category: "food", payee: "Swiggy", note: "Dinner (late)" },
  { key: "uber", date: "2026-11-05", category: "transport", payee: "Uber" },
  { key: "zomato", date: "2026-11-10", category: "food", payee: "Zomato", note: "50% off*" },
  { key: "metro", date: "2026-11-12", category: "transport", note: "Metro card" },
  { key: "bakery", date: "2026-11-20", category: "food", payee: "Swiss Bakery", note: "cake" },
];

async function seed(userId: string) {
  const ids = {
    food: await defaultCategoryId(ctx.db.db, userId, "Food"),
    transport: await defaultCategoryId(ctx.db.db, userId, "Transport"),
  };
  const documents = ROWS.map((row) =>
    buildTransactionDocument({
      userId,
      date: row.date,
      categoryId: buildObjectId({ hex: ids[row.category] }),
      payee: row.payee ?? null,
      note: row.note ?? null,
    }),
  );
  const trashed = buildTransactionDocument({
    userId,
    date: "2026-11-11",
    categoryId: buildObjectId({ hex: ids.food }),
    payee: "Swiggy",
    deletedAt: new Date("2026-12-31T00:00:00.000Z"),
  });
  const { insertedIds } = await transactions().insertMany([...documents, trashed]);
  const keyOf = new Map(
    Object.values(insertedIds).map((id, i) => [id.toHexString(), ROWS[i]?.key ?? "trashed"]),
  );
  return { ids, keyOf };
}

async function listKeys(cookie: string, keyOf: Map<string, string>, query: Record<string, string>) {
  const response = await api().list(cookie, query);
  expect(response.status).toBe(200);
  return response.body.data.items.map((item: { id: string }) => keyOf.get(item.id));
}

describe("GET /transactions filters", () => {
  it("[FR-5.10] every combination of dates, category and search returns exactly the matches", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { ids, keyOf } = await seed(userId);
    const cases: [Record<string, string>, string[]][] = [
      [{}, ["bakery", "metro", "zomato", "uber", "swiggy"]],
      [{ from: "2026-11-05" }, ["bakery", "metro", "zomato", "uber"]],
      [{ to: "2026-11-10" }, ["zomato", "uber", "swiggy"]],
      [{ from: "2026-11-05", to: "2026-11-12" }, ["metro", "zomato", "uber"]],
      [{ categoryId: ids.food }, ["bakery", "zomato", "swiggy"]],
      [{ q: "SWI" }, ["bakery", "swiggy"]],
      [{ q: "card" }, ["metro"]],
      [{ q: "swi", categoryId: ids.food, from: "2026-11-10" }, ["bakery"]],
      [{ categoryId: ids.transport, to: "2026-11-10" }, ["uber"]],
      [{ q: "nothing like this" }, []],
    ];
    for (const [query, expected] of cases) {
      expect(await listKeys(cookie, keyOf, query), JSON.stringify(query)).toEqual(expected);
    }
  });

  it("[FR-5.10] special characters in the search match themselves", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { keyOf } = await seed(userId);

    expect(await listKeys(cookie, keyOf, { q: "(late)" })).toEqual(["swiggy"]);
    expect(await listKeys(cookie, keyOf, { q: "50% off*" })).toEqual(["zomato"]);
    expect(await listKeys(cookie, keyOf, { q: ".*" })).toEqual([]);
    expect(await listKeys(cookie, keyOf, { q: "[" })).toEqual([]);
  });
});

describe("GET /transactions filters: paging, validation and shape", () => {
  it("[FR-5.10] pages through filtered results without gaps", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { ids, keyOf } = await seed(userId);

    const first = await api().list(cookie, { categoryId: ids.food, limit: "2" });
    const second = await api().list(cookie, {
      categoryId: ids.food,
      limit: "2",
      cursor: first.body.data.nextCursor,
    });

    const keys = [first, second].flatMap((page) =>
      page.body.data.items.map((item: { id: string }) => keyOf.get(item.id)),
    );
    expect(keys).toEqual(["bakery", "zomato", "swiggy"]);
    expect(second.body.data.nextCursor).toBeNull();
  });

  it("[FR-5.10] refuses an end date before the start date, or a bad category id", async () => {
    const { cookie } = await ctx.signIn();

    const range = await api().list(cookie, { from: "2026-11-10", to: "2026-11-01" });
    const category = await api().list(cookie, { categoryId: "not-an-id" });

    expect(range.status).toBe(400);
    expect(range.body.error.details).toEqual([
      { field: "to", message: "The end date can't be before the start date" },
    ]);
    expect(category.status).toBe(400);
    expect(category.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("[FR-5.10] filtered items carry no internal fields (DESIGN 6.6)", async () => {
    const { cookie, userId } = await ctx.signIn();
    await seed(userId);

    const response = await api().list(cookie, { q: "swi" });

    for (const item of response.body.data.items) {
      expect(Object.keys(item).sort()).toEqual([
        "amount",
        "categoryId",
        "currency",
        "date",
        "id",
        "note",
        "payee",
        "source",
        "type",
        "version",
      ]);
    }
  });
});
