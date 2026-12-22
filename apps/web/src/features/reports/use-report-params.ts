import { DEFAULT_TIMEZONE, isMonth, type Month, monthOf, todayIn } from "@money-manager/shared";
import { useSearchParams } from "react-router";
import { useMe } from "@/features/users/api.js";

/**
 * The month and the Lending toggle, kept in the URL so they survive a refresh and the back button
 * (DESIGN 8.9): `?month=2026-11&lending=off`. No month means this month (UI.md flow 2.7).
 */
export function useReportParams() {
  const [params, setParams] = useSearchParams();
  const { data: me } = useMe();
  const thisMonth = monthOf(todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date()));
  const asked = params.get("month");
  const month: Month = isMonth(asked) ? asked : thisMonth;
  const includeLending = params.get("lending") !== "off";

  function update(next: { month?: Month; includeLending?: boolean }) {
    const merged = new URLSearchParams(params);
    if (next.month !== undefined) merged.set("month", next.month);
    if (next.includeLending !== undefined) {
      if (next.includeLending) merged.delete("lending");
      else merged.set("lending", "off");
    }
    setParams(merged, { replace: true });
  }

  return {
    month,
    thisMonth,
    includeLending,
    setMonth: (value: Month) => update({ month: value }),
    setIncludeLending: (value: boolean) => update({ includeLending: value }),
  };
}
