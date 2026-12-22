import { type Id, todayIn } from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import { NotFoundError } from "../../errors.js";
import type { UsersRepository } from "../users/users.repository.js";
import type { GoalsRepository } from "./goals.repository.js";

/** What the goals service and its contribution actions use. */
export type GoalsServiceDeps = {
  goalsRepository: GoalsRepository;
  usersRepository: UsersRepository;
  clock: Clock;
};

/** "Today" in the user's timezone, for deadlines, contribution dates and status (FR-6.7, FR-9.4). */
export async function todayFor({ usersRepository, clock }: GoalsServiceDeps, userId: string) {
  const profile = await usersRepository.findByUserId(userId);
  if (profile === null) throw new NotFoundError();
  return todayIn(profile.timezone, clock.now());
}

/** The user's goal, or `404` (DESIGN 4.5). */
export async function loadGoal({ goalsRepository }: GoalsServiceDeps, userId: string, id: Id) {
  const goal = await goalsRepository.findById(userId, id);
  if (goal === null) throw new NotFoundError();
  return goal;
}
