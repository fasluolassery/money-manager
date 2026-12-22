import { type AwilixContainer, asFunction } from "awilix";
import { createReportsService } from "./reports.service.js";

/** One call from `container.ts` registers this feature (DESIGN 4.4). */
export function registerReportsModule(container: AwilixContainer): void {
  container.register({
    reportsService: asFunction(createReportsService).singleton(),
  });
}
