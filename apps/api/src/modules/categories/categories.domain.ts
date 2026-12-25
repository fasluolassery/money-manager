import {
  type CategoryId,
  type CategoryResponse,
  type CreateCategoryBody,
  type IconLook,
  INITIAL_RECORD_VERSION,
  LENDING_LOOK,
  RULE_MESSAGES,
  toId,
  type UpdateCategoryBody,
} from "@money-manager/shared";
import { RuleViolationError } from "../../errors.js";

export type CategoryType = "expense" | "income" | "both";

/** A category as services see it: plain values, no database types (DESIGN 5.3). */
export type Category = IconLook & {
  id: CategoryId;
  name: string;
  type: CategoryType;
  builtIn: boolean;
  version: number;
};

export type DefaultCategory = Pick<Category, "name" | "icon" | "colour" | "type" | "builtIn">;

/** The categories every new user starts with (FR-5.4, Spec Rule 5), Lending last. */
export const DEFAULT_CATEGORIES: readonly DefaultCategory[] = [
  { name: "Food", icon: "burger", colour: "orange", type: "expense", builtIn: false },
  { name: "Transport", icon: "bus", colour: "blue", type: "expense", builtIn: false },
  { name: "Rent", icon: "house", colour: "violet", type: "expense", builtIn: false },
  { name: "Bills", icon: "receipt", colour: "slate", type: "expense", builtIn: false },
  { name: "Shopping", icon: "bag", colour: "pink", type: "expense", builtIn: false },
  { name: "Health", icon: "heart", colour: "teal", type: "expense", builtIn: false },
  { name: "Entertainment", icon: "play", colour: "green", type: "expense", builtIn: false },
  { name: "Other", icon: "box", colour: "amber", type: "expense", builtIn: false },
  { name: "Salary", icon: "briefcase", colour: "green", type: "income", builtIn: false },
  { name: "Other income", icon: "wallet", colour: "teal", type: "income", builtIn: false },
  { name: "Lending", ...LENDING_LOOK, type: "both", builtIn: true },
];

/** The lowercase copy that makes names unique per user, ignoring case (FR-5.6, DESIGN 5.1). */
export function categoryNameLower(name: string): string {
  return name.normalize("NFC").toLowerCase();
}

/** A new category as `POST /categories` stores it (FR-5.5). */
export type NewCategory = Omit<Category, "id"> & {
  userId: string;
  nameLower: string;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** What `PATCH /categories/:id` writes; the repository adds the version bump. */
export type CategoryChanges = Partial<Pick<Category, "name" | "icon" | "colour" | "type">> & {
  nameLower?: string;
  updatedAt: Date;
};

export function buildNewCategory(userId: string, body: CreateCategoryBody, now: Date): NewCategory {
  return {
    userId,
    name: body.name,
    nameLower: categoryNameLower(body.name),
    icon: body.icon,
    colour: body.colour,
    type: body.type,
    builtIn: false,
    idempotencyKey: body.idempotencyKey ?? null,
    createdAt: now,
    updatedAt: now,
    version: INITIAL_RECORD_VERSION,
  };
}

/** The fields a `PATCH` changes; a new name brings its lowercase copy (FR-5.6). */
export function buildCategoryChanges(body: UpdateCategoryBody, now: Date): CategoryChanges {
  return {
    ...(body.name !== undefined && { name: body.name, nameLower: categoryNameLower(body.name) }),
    ...(body.icon !== undefined && { icon: body.icon }),
    ...(body.colour !== undefined && { colour: body.colour }),
    ...(body.type !== undefined && { type: body.type }),
    updatedAt: now,
  };
}

/** Lending can get a new icon and colour, but never a new name or type (FR-8.9, FR-5.3). */
export function assertEditable(category: Pick<Category, "builtIn">, body: UpdateCategoryBody) {
  if (category.builtIn && (body.name !== undefined || body.type !== undefined)) {
    throw new RuleViolationError(RULE_MESSAGES.lendingCategoryLocked);
  }
}

/** Lending can't be deleted (FR-8.9). */
export function assertDeletable(category: Pick<Category, "builtIn">): void {
  if (category.builtIn) throw new RuleViolationError(RULE_MESSAGES.lendingCategoryLocked);
}

/** Whether a `PATCH` asks for a different type than the category has. */
export function changesType(category: Pick<Category, "type">, body: UpdateCategoryBody): boolean {
  return body.type !== undefined && body.type !== category.type;
}

/** A category's type is fixed once it has transactions, trashed ones included, or bills (FR-5.7). */
export function assertTypeChangeAllowed(inUse: boolean): void {
  if (inUse) throw new RuleViolationError(RULE_MESSAGES.categoryTypeLocked);
}

/**
 * Transactions of a deleted category move to another of the user's categories of the same type
 * (FR-5.8). `null` means the target doesn't exist for this user. Lending's "both" never matches.
 */
export function assertMoveTarget(
  category: Pick<Category, "id" | "type">,
  target: Pick<Category, "id" | "type"> | null,
): void {
  if (target === null) throw new RuleViolationError(RULE_MESSAGES.categoryNotFound);
  if (target.id === category.id) throw new RuleViolationError(RULE_MESSAGES.moveTargetSame);
  if (target.type !== category.type) throw new RuleViolationError(RULE_MESSAGES.moveTargetType);
}

/** The API shape of a category (DESIGN 6.6): no owner, lowercase name or retry key. */
export function toCategoryResponse(category: Category): CategoryResponse {
  return {
    id: toId(category.id),
    name: category.name,
    icon: category.icon,
    colour: category.colour,
    type: category.type,
    builtIn: category.builtIn,
    version: category.version,
  };
}
