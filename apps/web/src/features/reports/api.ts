import type {
  ReportsComparisonResponse,
  ReportsSummaryResponse,
  ReportsTrendResponse,
} from "@money-manager/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";

const lending = (includeLending: boolean) => `includeLending=${includeLending}`;

/** A month's spent, income, left over and categories, and the picker's range (DESIGN 6.5). */
export function useReportsSummary(month: string, includeLending: boolean) {
  return useQuery({
    queryKey: queryKeys.reports.summary(month, includeLending),
    queryFn: () =>
      apiRequest<ReportsSummaryResponse>(
        `/reports/summary?month=${month}&${lending(includeLending)}`,
      ),
    placeholderData: keepPreviousData,
  });
}

/** Spending for each of the last 6 months (FR-5.15). */
export function useReportsTrend(includeLending: boolean) {
  return useQuery({
    queryKey: queryKeys.reports.trend(includeLending),
    queryFn: () =>
      apiRequest<ReportsTrendResponse>(`/reports/trend?months=6&${lending(includeLending)}`),
    placeholderData: keepPreviousData,
  });
}

/** Per-category spending against the same days of the month before (FR-5.16). */
export function useReportsComparison(month: string, includeLending: boolean) {
  return useQuery({
    queryKey: queryKeys.reports.comparison(month, includeLending),
    queryFn: () =>
      apiRequest<ReportsComparisonResponse>(
        `/reports/comparison?month=${month}&${lending(includeLending)}`,
      ),
    placeholderData: keepPreviousData,
  });
}
