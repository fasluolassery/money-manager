import { type HomePeriod, type Paise, sharePercent } from "@money-manager/shared";
import { type IconLook, PLAIN_LOOK } from "@money-manager/shared/icons";
import { Amount } from "@/components/Amount.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { SectionCard } from "@/components/SectionCard.js";
import { SplitBar } from "./SplitBar.js";

type Row = IconLook & { key: string; name: string; spent: Paise; share: number };

/** The biggest categories, then the others as one row when there are any. */
function rowsOf({ categories, otherSpent, spent }: HomePeriod): Row[] {
  const rows: Row[] = categories.map((category) => ({ ...category, key: category.categoryId }));
  if (otherSpent === 0) return rows;
  const share = sharePercent(otherSpent, spent);
  return [
    ...rows,
    { ...PLAIN_LOOK, key: "rest", name: "Everything else", spent: otherSpent, share },
  ];
}

/** Where the chosen period's money went, by category (FR-12.3). Hidden with nothing spent. */
export function SpendingCard({ period, name }: { period: HomePeriod; name: string }) {
  const rows = rowsOf(period);
  if (rows.length === 0) return null;
  return (
    <SectionCard
      title="Where it went"
      action={<span className="text-label text-text-muted">{name}</span>}
    >
      <div className="py-2">
        <SplitBar parts={rows.map(({ key, spent }) => ({ key, paise: spent }))} />
      </div>
      <ul className="flex flex-col">
        {rows.map((row) => (
          <li key={row.key} className="flex min-h-12 items-center gap-3">
            <IconTile icon={row.icon} colour={row.colour} />
            <span className="flex-1 truncate text-body text-text">{row.name}</span>
            <Amount paise={row.spent} variant="expense" />
            <span className="w-10 text-right text-caption text-text-muted tabular-nums">
              {row.share}%
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
