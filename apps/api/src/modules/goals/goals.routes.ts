import {
  contributionParamsSchema,
  createContributionBodySchema,
  createGoalBodySchema,
  deletedGoalResponseSchema,
  goalListQuerySchema,
  goalListResponseSchema,
  goalParamsSchema,
  goalResponseSchema,
  goalVersionBodySchema,
  updateContributionBodySchema,
  updateGoalBodySchema,
} from "@money-manager/shared";
import { type Request, type Response, Router } from "express";
import type { AppCradle } from "../../container.js";
import { getSessionUser } from "../../middleware/require-auth.js";
import { createRespond } from "../../respond.js";
import { registerRoute } from "../../route-registry.js";

const GOAL = "/api/v1/goals/{id}";
const CONTRIBUTION = `${GOAL}/contributions/{contributionId}`;
const ANSWERS = {
  invalid: { description: "Invalid fields, or a past deadline or future date (VALIDATION_ERROR)" },
  notFound: { description: "No such goal or contribution for this user (NOT_FOUND)" },
  stale: { description: "The goal changed on another device (STALE_RECORD)" },
  completed: { description: "The goal is completed and takes no contributions (RULE_VIOLATION)" },
};

const DOCS = [
  {
    method: "GET",
    path: "/api/v1/goals",
    summary: "The user's goals, newest first; filter active (overdue included) or completed",
    responseSchema: goalListResponseSchema,
    additionalResponses: { 400: ANSWERS.invalid },
  },
  {
    method: "POST",
    path: "/api/v1/goals",
    summary: "Create a goal; a retry with the same idempotencyKey returns the first one with 200",
    requestSchema: createGoalBodySchema,
    responseSchema: goalResponseSchema,
    additionalResponses: { 201: { description: "Created" }, 400: ANSWERS.invalid },
  },
  {
    method: "GET",
    path: GOAL,
    summary: "One goal with its progress and contributions",
    responseSchema: goalResponseSchema,
    additionalResponses: { 404: ANSWERS.notFound },
  },
  {
    method: "PATCH",
    path: GOAL,
    summary: "Edit a goal, completed or not; a new target can complete it or open it again",
    requestSchema: updateGoalBodySchema,
    responseSchema: goalResponseSchema,
    additionalResponses: { 400: ANSWERS.invalid, 404: ANSWERS.notFound, 409: ANSWERS.stale },
  },
  {
    method: "DELETE",
    path: GOAL,
    summary: "Delete a goal and its contributions for good",
    requestSchema: goalVersionBodySchema,
    responseSchema: deletedGoalResponseSchema,
    additionalResponses: { 404: ANSWERS.notFound, 409: ANSWERS.stale },
  },
  {
    method: "POST",
    path: `${GOAL}/contributions`,
    summary:
      "Add a contribution (no transaction); the one that reaches the target completes the goal; a retry with the same idempotencyKey returns the goal with 200",
    requestSchema: createContributionBodySchema,
    responseSchema: goalResponseSchema,
    additionalResponses: {
      201: { description: "Added; the body is the goal" },
      400: ANSWERS.invalid,
      404: ANSWERS.notFound,
      409: ANSWERS.stale,
      422: ANSWERS.completed,
    },
  },
  {
    method: "PATCH",
    path: CONTRIBUTION,
    summary: "Fix a contribution; dropping below the target makes the goal active again",
    requestSchema: updateContributionBodySchema,
    responseSchema: goalResponseSchema,
    additionalResponses: { 400: ANSWERS.invalid, 404: ANSWERS.notFound, 409: ANSWERS.stale },
  },
  {
    method: "DELETE",
    path: CONTRIBUTION,
    summary: "Delete a contribution; dropping below the target makes the goal active again",
    requestSchema: goalVersionBodySchema,
    responseSchema: goalResponseSchema,
    additionalResponses: { 404: ANSWERS.notFound, 409: ANSWERS.stale },
  },
] as const;

for (const doc of DOCS) registerRoute({ ...doc, auth: true });

/** Goals HTTP routes under `/api/v1` (DESIGN 4.1, 6.5); bodies and queries are parsed here. */
export function createGoalsRoutes({ cradle }: { cradle: AppCradle }): Router {
  const router = Router();
  const { goalsService: goals, config, logger } = cradle;
  const respond = createRespond(config.NODE_ENV, logger);
  const user = (req: Request) => getSessionUser(req).userId;
  const goalId = (req: Request) => goalParamsSchema.parse(req.params).id;
  const contribution = (req: Request) => contributionParamsSchema.parse(req.params);
  const sendGoal = (
    res: Response,
    goal: Parameters<typeof goalResponseSchema.parse>[0],
    status = 200,
  ) => respond(res, goalResponseSchema, goal, status);

  router.get("/goals", async (req, res) => {
    const query = goalListQuerySchema.parse(req.query);
    respond(res, goalListResponseSchema, await goals.listGoals(user(req), query));
  });
  router.post("/goals", async (req, res) => {
    const created = await goals.createGoal(user(req), createGoalBodySchema.parse(req.body));
    sendGoal(res, created.goal, created.created ? 201 : 200);
  });
  router.get("/goals/:id", async (req, res) =>
    sendGoal(res, await goals.getGoal(user(req), goalId(req))),
  );
  router.patch("/goals/:id", async (req, res) => {
    const body = updateGoalBodySchema.parse(req.body);
    sendGoal(res, await goals.updateGoal(user(req), goalId(req), body));
  });
  router.delete("/goals/:id", async (req, res) => {
    const { version } = goalVersionBodySchema.parse(req.body);
    respond(
      res,
      deletedGoalResponseSchema,
      await goals.deleteGoal(user(req), goalId(req), version),
    );
  });
  router.post("/goals/:id/contributions", async (req, res) => {
    const body = createContributionBodySchema.parse(req.body);
    const added = await goals.addContribution(user(req), goalId(req), body);
    sendGoal(res, added.goal, added.created ? 201 : 200);
  });
  router.patch("/goals/:id/contributions/:contributionId", async (req, res) => {
    const body = updateContributionBodySchema.parse(req.body);
    sendGoal(res, await goals.editContribution(user(req), contribution(req), body));
  });
  router.delete("/goals/:id/contributions/:contributionId", async (req, res) => {
    const { version } = goalVersionBodySchema.parse(req.body);
    sendGoal(res, await goals.deleteContribution(user(req), contribution(req), version));
  });
  return router;
}
