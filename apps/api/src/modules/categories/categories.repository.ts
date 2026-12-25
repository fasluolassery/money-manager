import { type CategoryId, CONFLICT_MESSAGES, INITIAL_RECORD_VERSION } from "@money-manager/shared";
import { type Collection, type Db, type Filter, ObjectId, type WithId } from "mongodb";
import {
  duplicateKeyIndexName,
  isDuplicateKeyError,
  translateDriverError,
} from "../../db/errors.js";
import type { DbSession } from "../../db/transaction.js";
import { deleteOwnedVersioned, updateOwnedVersioned } from "../../db/versioned-write.js";
import {
  CATEGORIES_COLLECTION,
  CATEGORIES_IDEMPOTENCY_INDEX,
  CATEGORIES_NAME_INDEX,
  type CategoryDocument,
} from "./categories.collection.js";
import {
  type Category,
  type CategoryChanges,
  categoryNameLower,
  DEFAULT_CATEGORIES,
  type NewCategory,
} from "./categories.domain.js";

export type CategoriesRepository = ReturnType<typeof createCategoriesRepository>;
type Categories = Collection<CategoryDocument>;
type Owned = { id: CategoryId; userId: string };

/** A duplicate name is a `409` with our message (FR-5.6, DESIGN 9.6). */
const NAME_CONFLICT = { [CATEGORIES_NAME_INDEX]: CONFLICT_MESSAGES.categoryName };

function toCategory(document: WithId<CategoryDocument>): Category {
  return {
    id: document._id.toHexString() as CategoryId,
    name: document.name,
    icon: document.icon,
    colour: document.colour,
    type: document.type,
    builtIn: document.builtIn,
    version: document.version,
  };
}

async function findOne(
  categories: Categories,
  filter: Filter<CategoryDocument>,
  session?: DbSession,
): Promise<Category | null> {
  const document = await categories.findOne(filter, { session });
  return document === null ? null : toCategory(document);
}

/** Every category of the user, in the order they were made: defaults first, Lending last. */
async function listByUser(categories: Categories, userId: string): Promise<Category[]> {
  const documents = await categories.find({ userId }).sort({ _id: 1 }).toArray();
  return documents.map(toCategory);
}

/**
 * Saves a new category. A parallel retry with the same key returns the one saved first
 * (DESIGN 6.4); a name the user already has is a `409` (FR-5.6).
 */
async function insertCategory(
  categories: Categories,
  category: NewCategory,
): Promise<{ category: Category; created: boolean }> {
  try {
    const { insertedId } = await categories.insertOne({ ...category });
    return { category: toCategory({ ...category, _id: insertedId }), created: true };
  } catch (error) {
    const key = category.idempotencyKey;
    const retried =
      key !== null &&
      isDuplicateKeyError(error) &&
      duplicateKeyIndexName(error) === CATEGORIES_IDEMPOTENCY_INDEX;
    const existing = retried
      ? await findOne(categories, { userId: category.userId, idempotencyKey: key })
      : null;
    if (existing !== null) return { category: existing, created: false };
    return translateDriverError(error, NAME_CONFLICT);
  }
}

/** Applies `changes` when `version` still matches (DESIGN 4.7); a taken name is a `409`. */
async function updateCategory(
  db: Db,
  category: Owned & { version: number },
  changes: CategoryChanges,
) {
  try {
    const updated = await updateOwnedVersioned(
      db.collection(CATEGORIES_COLLECTION),
      category,
      changes,
    );
    return toCategory(updated as WithId<CategoryDocument>);
  } catch (error) {
    return translateDriverError(error, NAME_CONFLICT);
  }
}

/**
 * Adds the default set and the built-in Lending category for a user (FR-5.4). Each one
 * is inserted only if the user has no category of that name yet, so a repeat call, or one
 * after the profile was lost, adds nothing and never overwrites an edited category.
 */
async function insertDefaultCategories(
  categories: Categories,
  userId: string,
  options: { now: Date; session?: DbSession | undefined },
): Promise<void> {
  const operations = DEFAULT_CATEGORIES.map((category) => {
    const nameLower = categoryNameLower(category.name);
    return {
      updateOne: {
        filter: { userId, nameLower },
        update: {
          $setOnInsert: {
            userId,
            name: category.name,
            nameLower,
            icon: category.icon,
            colour: category.colour,
            type: category.type,
            builtIn: category.builtIn,
            createdAt: options.now,
            updatedAt: options.now,
            version: INITIAL_RECORD_VERSION,
          },
        },
        upsert: true,
      },
    };
  });
  try {
    await categories.bulkWrite(operations, { session: options.session });
  } catch (error) {
    translateDriverError(error);
  }
}

/** Categories collection access (DESIGN 5.3). Every query filters by `userId` (DESIGN 4.5). */
export function createCategoriesRepository({ db }: { db: Db }) {
  const categories = db.collection<CategoryDocument>(CATEGORIES_COLLECTION);
  const at = (owned: Owned, version: number) => ({ ...owned, version });

  return {
    /** The user's category with this id, or null if it doesn't exist or isn't theirs (4.5). */
    findById: (userId: string, categoryId: CategoryId, session?: DbSession) =>
      findOne(categories, { _id: new ObjectId(categoryId), userId }, session),
    findByIdempotencyKey: (userId: string, key: string) =>
      findOne(categories, { userId, idempotencyKey: key }),
    listByUser: (userId: string) => listByUser(categories, userId),
    insertCategory: (category: NewCategory) => insertCategory(categories, category),
    updateCategory: (category: Owned, version: number, changes: CategoryChanges) =>
      updateCategory(db, at(category, version), changes),
    /** Deletes when `version` still matches (DESIGN 4.7); joins `session` when given (4.6). */
    deleteCategory: (category: Owned, version: number, session?: DbSession) =>
      deleteOwnedVersioned(db.collection(CATEGORIES_COLLECTION), at(category, version), {
        session,
      }),
    insertDefaultCategories: (userId: string, now: Date, session?: DbSession) =>
      insertDefaultCategories(categories, userId, { now, session }),
  };
}
