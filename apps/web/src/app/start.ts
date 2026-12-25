import { queryClient } from "./query-client.js";
import { loadStartData } from "./start-data.js";

/** Runs on import, before the router's module does (DESIGN 12). */
void loadStartData(queryClient, window.location.pathname);
