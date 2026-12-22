import { type AwilixContainer, asFunction } from "awilix";
import { createTransactionsRepository } from "./transactions.repository.js";
import {
  createTransactionsService,
  createTransactionsTrashService,
} from "./transactions.service.js";

/** One call from `container.ts` registers this feature (DESIGN 4.4). */
export function registerTransactionsModule(container: AwilixContainer): void {
  container.register({
    transactionsRepository: asFunction(createTransactionsRepository).singleton(),
    transactionsService: asFunction(createTransactionsService).singleton(),
    transactionsTrashService: asFunction(createTransactionsTrashService).singleton(),
  });
}
