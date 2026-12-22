import { type AwilixContainer, asFunction } from "awilix";
import { createLendingRepository } from "./lending.repository.js";
import { createLendingService } from "./lending.service.js";

/** One call from `container.ts` registers this feature (DESIGN 4.4). */
export function registerLendingModule(container: AwilixContainer): void {
  container.register({
    lendingRepository: asFunction(createLendingRepository).singleton(),
    lendingService: asFunction(createLendingService).singleton(),
  });
}
