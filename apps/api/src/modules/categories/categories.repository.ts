import { type CategoryId, INITIAL_RECORD_VERSION } from "@money-manager/shared";
import { type Db, ObjectId, type WithId } from "mongodb";
import { translateDriverError } from "../../db/errors.js";
import type { DbSession } from "../../db/transaction.js";
import { CATEGORIES_COLLECTION, type CategoryDocument } from "./categories.collection.js";
import { type Category, categoryNameLower, DEFAULT_CATEGORIES } from "./categories.domain.js";

export type CategoriesRepository = ReturnType<typeof createCategoriesRepository>;

function toCategory(document: WithId<CategoryDocument>): Category {
  return {
    id: document._id.toHexString() as CategoryId,
    name: document.name,
    emoji: document.emoji,
    type: document.type,
    builtIn: document.builtIn,
    version: document.version,
  };
}

/** Categories collection access (DESIGN 5.3). Every query filters by `userId` (DESIGN 4.5). */
export function createCategoriesRepository({ db }: { db: Db }) {
  const categories = db.collection<CategoryDocument>(CATEGORIES_COLLECTION);

  return {
    /** The user's category with this id, or null if it doesn't exist or isn't theirs (DESIGN 4.5). */
    async findById(
      userId: string,
      categoryId: CategoryId,
      session?: DbSession,
    ): Promise<Category | null> {
      const document = await categories.findOne(
        { _id: new ObjectId(categoryId), userId },
        { session },
      );
      return document === null ? null : toCategory(document);
    },

    /**
     * Adds the default set and the built-in Lending category for a user (FR-5.4). Each one
     * is inserted only if the user has no category of that name yet, so a repeat call, or one
     * after the profile was lost, adds nothing and never overwrites an edited category.
     */
    async insertDefaultCategories(userId: string, now: Date, session?: DbSession): Promise<void> {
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
                emoji: category.emoji,
                type: category.type,
                builtIn: category.builtIn,
                createdAt: now,
                updatedAt: now,
                version: INITIAL_RECORD_VERSION,
              },
            },
            upsert: true,
          },
        };
      });
      try {
        await categories.bulkWrite(operations, { session });
      } catch (error) {
        translateDriverError(error);
      }
    },
  };
}
