import type {
  CreateContributionBody,
  CreateGoalBody,
  DeletedGoalResponse,
  GoalResponse,
  UpdateContributionBody,
  UpdateGoalBody,
} from "@money-manager/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { celebrate } from "@/lib/celebrate.js";
import { queryKeys } from "@/lib/query-keys.js";
import { refreshQueries } from "@/lib/refresh-queries.js";

const send = (method: string, body: object) => ({ method, body: JSON.stringify(body) });

/** Active goals (overdue included) or completed ones (FR-6.7, DESIGN 6.5). */
export function useGoals(status: "active" | "completed") {
  return useQuery({
    queryKey: queryKeys.goals.list(status),
    queryFn: () => apiRequest<GoalResponse[]>(`/goals?status=${status}`),
  });
}

export function useGoal(id: string) {
  return useQuery({
    queryKey: queryKeys.goals.detail(id),
    queryFn: () => apiRequest<GoalResponse>(`/goals/${id}`),
  });
}

/**
 * A goal change refreshes every goal list and detail (DESIGN 8.11), so a goal that reaches its
 * target moves to Completed straight away. When this change completed it, the confetti plays
 * with "{goal} complete!" (UI.md 2.6, 6.4, 9.3).
 */
function useGoalMutation<T>(request: (variables: T) => Promise<GoalResponse>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: async (goal, variables) => {
      const before = (variables as { before?: GoalResponse }).before;
      if (goal.status === "completed" && before?.status !== "completed") {
        celebrate("big", `${goal.name} complete!`);
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.goals.all() });
    },
  });
}

/** Each change carries the goal as it was, to tell when it completes. */
type Change<B> = { before: GoalResponse; body: B };
type ContributionChange<B> = Change<B> & { contributionId: string };

export function useCreateGoal() {
  return useGoalMutation((body: CreateGoalBody) =>
    apiRequest<GoalResponse>("/goals", send("POST", body)),
  );
}

export function useUpdateGoal() {
  return useGoalMutation(({ before, body }: Change<UpdateGoalBody>) =>
    apiRequest<GoalResponse>(`/goals/${before.id}`, send("PATCH", body)),
  );
}

export function useAddContribution() {
  return useGoalMutation(({ before, body }: Change<CreateContributionBody>) =>
    apiRequest<GoalResponse>(`/goals/${before.id}/contributions`, send("POST", body)),
  );
}

export function useEditContribution() {
  return useGoalMutation(
    ({ before, contributionId, body }: ContributionChange<UpdateContributionBody>) =>
      apiRequest<GoalResponse>(
        `/goals/${before.id}/contributions/${contributionId}`,
        send("PATCH", body),
      ),
  );
}

export function useDeleteContribution() {
  return useGoalMutation(({ before, contributionId }: ContributionChange<object>) =>
    apiRequest<GoalResponse>(
      `/goals/${before.id}/contributions/${contributionId}`,
      send("DELETE", { version: before.version }),
    ),
  );
}

/** Deletes a goal and its contributions for good (FR-6.12). */
export function useDeleteGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (goal: Pick<GoalResponse, "id" | "version">) =>
      apiRequest<DeletedGoalResponse>(
        `/goals/${goal.id}`,
        send("DELETE", { version: goal.version }),
      ),
    onSuccess: (_deleted, goal) =>
      refreshQueries(queryClient, [queryKeys.goals.all()], queryKeys.goals.detail(goal.id)),
  });
}
