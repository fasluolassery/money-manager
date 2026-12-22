import { type AwilixContainer, asFunction } from "awilix";
import { createBillsRepository } from "./bills.repository.js";
import { createBillsService } from "./bills.service.js";

/** One call from `container.ts` registers this feature (DESIGN 4.4). */
export function registerBillsModule(container: AwilixContainer): void {
  container.register({
    billsRepository: asFunction(createBillsRepository).singleton(),
    billsService: asFunction(createBillsService).singleton(),
  });
}
