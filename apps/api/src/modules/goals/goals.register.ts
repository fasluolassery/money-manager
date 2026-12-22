import { type AwilixContainer, asFunction } from "awilix";
import { createGoalsRepository } from "./goals.repository.js";
import { createGoalsService } from "./goals.service.js";

/** One call from `container.ts` registers this feature (DESIGN 4.4). */
export function registerGoalsModule(container: AwilixContainer): void {
  container.register({
    goalsRepository: asFunction(createGoalsRepository).singleton(),
    goalsService: asFunction(createGoalsService).singleton(),
  });
}
