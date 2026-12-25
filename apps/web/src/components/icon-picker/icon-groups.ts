import type { IconName } from "@money-manager/shared/icons";

interface IconGroup {
  label: string;
  icons: readonly IconName[];
}

/** The icon picker's groups (UI.md 5.4). Every icon is in exactly one. */
export const ICON_GROUPS: readonly IconGroup[] = [
  { label: "Food & drink", icons: ["burger", "cutlery", "coffee", "basket"] },
  { label: "Transport", icons: ["bus", "car", "bike", "train", "plane", "fuel"] },
  {
    label: "Home & bills",
    icons: ["house", "receipt", "bulb", "drop", "wifi", "phone", "sofa", "wrench"],
  },
  { label: "Shopping", icons: ["bag", "shirt", "gift", "box"] },
  { label: "Health", icons: ["heart", "pill", "dumbbell"] },
  { label: "Fun", icons: ["play", "gamepad", "music", "book", "camera"] },
  { label: "Money & work", icons: ["briefcase", "wallet", "coins", "bank", "card", "exchange"] },
  {
    label: "Goals & more",
    icons: ["target", "beach", "laptop", "lifebuoy", "graduation", "paw", "tag", "star"],
  },
];
