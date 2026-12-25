import type { CalendarDate, Id, Paise } from "@money-manager/shared";
import { type Collection, type Db, type Filter, ObjectId, type WithId } from "mongodb";
import { duplicateKeyIndexName, isDuplicateKeyError } from "../../db/errors.js";
import { deleteOwnedVersioned, updateOwnedVersioned } from "../../db/versioned-write.js";
import type { GoalChanges, NewGoal } from "./goal-records.domain.js";
import {
  GOALS_COLLECTION,
  GOALS_IDEMPOTENCY_INDEX,
  type GoalDocument,
} from "./goals.collection.js";
import type { Contribution, Goal } from "./goals.domain.js";

export type GoalsRepository = ReturnType<typeof createGoalsRepository>;
type Goals = Collection<GoalDocument>;
type Owned = { id: Id; userId: string };

function toGoal(document: WithId<GoalDocument>): Goal {
  return {
    id: document._id.toHexString() as Id,
    userId: document.userId,
    name: document.name,
    targetAmount: document.targetAmount as Paise,
    deadline: document.deadline as CalendarDate | null,
    icon: document.icon,
    colour: document.colour,
    contributions: document.contributions.map((c) => ({
      id: c._id.toHexString() as Id,
      amount: c.amount as Paise,
      date: c.date as CalendarDate,
      idempotencyKey: c.idempotencyKey,
    })),
    completedAt: document.completedAt,
    version: document.version,
  };
}

const toContributionDocument = (c: Contribution) => ({
  _id: new ObjectId(c.id),
  amount: c.amount,
  date: c.date,
  idempotencyKey: c.idempotencyKey,
});

async function findOne(goals: Goals, filter: Filter<GoalDocument>) {
  const document = await goals.findOne(filter);
  return document === null ? null : toGoal(document);
}

/** Saves a new goal; a parallel retry with the same key returns the one saved first (6.4). */
async function insertGoal(goals: Goals, goal: NewGoal): Promise<{ goal: Goal; created: boolean }> {
  try {
    const { insertedId } = await goals.insertOne({ ...goal });
    return { goal: toGoal({ ...goal, _id: insertedId }), created: true };
  } catch (error) {
    const retried =
      goal.idempotencyKey !== null &&
      isDuplicateKeyError(error) &&
      duplicateKeyIndexName(error) === GOALS_IDEMPOTENCY_INDEX;
    const existing = retried
      ? await findOne(goals, { userId: goal.userId, idempotencyKey: goal.idempotencyKey })
      : null;
    if (existing === null) throw error;
    return { goal: existing, created: false };
  }
}

/** Active goals (overdue included) or completed ones, newest first (FR-6.7, DESIGN 5.4). */
async function listGoals(goals: Goals, userId: string, completed: boolean | undefined) {
  const filter: Filter<GoalDocument> = { userId };
  if (completed !== undefined) filter.completedAt = completed ? { $ne: null } : null;
  return (await goals.find(filter).sort({ createdAt: -1, _id: -1 }).toArray()).map(toGoal);
}

/** Goals with their embedded contributions (DESIGN 5.3); every query filters by `userId`. */
export function createGoalsRepository({ db }: { db: Db }) {
  const goals: Goals = db.collection<GoalDocument>(GOALS_COLLECTION);
  const versioned = () => db.collection(GOALS_COLLECTION);
  return {
    newId: () => new ObjectId().toHexString() as Id,
    findById: (userId: string, id: Id) => findOne(goals, { _id: new ObjectId(id), userId }),
    findByIdempotencyKey: (userId: string, key: string) =>
      findOne(goals, { userId, idempotencyKey: key }),
    list: (userId: string, completed?: boolean) => listGoals(goals, userId, completed),
    insertGoal: (goal: NewGoal) => insertGoal(goals, goal),
    updateGoal: async (goal: Owned, version: number, changes: GoalChanges) => {
      const { contributions, ...rest } = changes;
      const fields =
        contributions === undefined
          ? rest
          : { ...rest, contributions: contributions.map(toContributionDocument) };
      return toGoal(
        (await updateOwnedVersioned(
          versioned(),
          { ...goal, version },
          fields,
        )) as WithId<GoalDocument>,
      );
    },
    deleteGoal: (goal: Owned, version: number) =>
      deleteOwnedVersioned(versioned(), { ...goal, version }),
  };
}
