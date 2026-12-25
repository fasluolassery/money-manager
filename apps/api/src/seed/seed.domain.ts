import {
  addDays,
  addMonths,
  type CalendarDate,
  type CreateGoalBody,
  type CreateLendingBody,
  type CreateTransactionBody,
  dayInMonth,
  dayOfMonth,
  type Month,
  monthBounds,
  monthOf,
  type Paise,
  parseRupees,
} from "@money-manager/shared";

/** Thrown when the seed would write anywhere but a development database (DESIGN 11.8). */
export class UnsafeSeedTargetError extends Error {
  constructor(reason: string) {
    super(`Refusing to seed: ${reason}`);
    this.name = "UnsafeSeedTargetError";
  }
}

/** The database named in a MongoDB connection string, or null when it names none. */
export function databaseNameInUri(uri: string): string | null {
  const afterHosts = uri.replace(/^mongodb(?:\+srv)?:\/\/[^/]*/, "");
  const name = afterHosts.replace(/^\//, "").split("?")[0] ?? "";
  return name === "" ? null : decodeURIComponent(name);
}

/**
 * The seed runs only outside production and only against a database whose name ends with
 * `-dev`, both the one the app will use and any named in `MONGODB_URI` (DESIGN 11.8, D-46).
 */
export function assertSafeToSeed(target: { nodeEnv: string; uri: string; dbName: string }): void {
  if (target.nodeEnv === "production") throw new UnsafeSeedTargetError("NODE_ENV is production");
  const inUri = databaseNameInUri(target.uri);
  for (const name of [target.dbName, inUri]) {
    if (name !== null && !name.endsWith("-dev")) {
      throw new UnsafeSeedTargetError(`database "${name}" doesn't end with -dev`);
    }
  }
}

/** A small seeded random number generator (mulberry32), so every run makes the same data. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** A day-to-day spend: its category, likely payees and notes, and a rupee range. */
type Habit = {
  category: string;
  payees: readonly string[];
  notes: readonly string[];
  rupees: readonly [number, number];
};

const DAILY_HABITS: readonly Habit[] = [
  {
    category: "Food",
    payees: ["Swiggy", "Zomato", "Chai Point", ""],
    notes: ["Lunch", "Dinner", ""],
    rupees: [80, 650],
  },
  {
    category: "Food",
    payees: ["BigBasket", "Reliance Fresh", "More"],
    notes: ["Groceries", ""],
    rupees: [300, 2400],
  },
  {
    category: "Transport",
    payees: ["Uber", "Ola", "Namma Metro", ""],
    notes: ["Office", "", "Airport"],
    rupees: [40, 750],
  },
  {
    category: "Shopping",
    payees: ["Amazon", "Flipkart", "Decathlon"],
    notes: ["", "Gift", "Shoes"],
    rupees: [250, 4500],
  },
  {
    category: "Entertainment",
    payees: ["PVR", "BookMyShow", "Spotify"],
    notes: ["Movie", ""],
    rupees: [120, 900],
  },
  {
    category: "Health",
    payees: ["Apollo Pharmacy", "1mg"],
    notes: ["Medicines", ""],
    rupees: [90, 1600],
  },
  { category: "Other", payees: ["", "Barber"], notes: ["Haircut", ""], rupees: [50, 500] },
];

/** A transaction that comes every month on the same day (rent, salary, bills). */
type MonthlyEntry = Omit<CreateTransactionBody, "categoryId" | "date"> & {
  category: string;
  day: number;
};

const MONTHLY: readonly MonthlyEntry[] = [
  {
    day: 1,
    category: "Salary",
    type: "income",
    amount: 6_500_000 as Paise,
    payee: "Acme Corp",
    note: "Salary",
  },
  {
    day: 2,
    category: "Rent",
    type: "expense",
    amount: 1_500_000 as Paise,
    payee: "Landlord",
    note: "Rent",
  },
  {
    day: 5,
    category: "Bills",
    type: "expense",
    amount: 184_000 as Paise,
    payee: "BESCOM",
    note: "Electricity",
  },
  {
    day: 8,
    category: "Bills",
    type: "expense",
    amount: 59_900 as Paise,
    payee: "Airtel",
    note: "Broadband",
  },
  {
    day: 20,
    category: "Other income",
    type: "income",
    amount: 450_000 as Paise,
    payee: "Freelance client",
    note: "",
  },
];

/** A transaction to create, with its category named rather than identified. */
export type SampleTransaction = Omit<CreateTransactionBody, "categoryId"> & { category: string };

const pick = <T>(random: () => number, items: readonly T[]): T =>
  items[Math.floor(random() * items.length)] as T;

/** A whole number of rupees in the range, as paise (DESIGN 5.1: money is converted in one place). */
function rupeesIn(random: () => number, [low, high]: readonly [number, number]): Paise {
  const paise = parseRupees(String(Math.round(low + random() * (high - low))));
  if (paise === null) throw new Error("Sample amount out of range");
  return paise;
}

function withText(sample: SampleTransaction): SampleTransaction {
  const { payee, note, ...rest } = sample;
  return { ...rest, ...(payee ? { payee } : {}), ...(note ? { note } : {}) };
}

function dailySpending(random: () => number, date: CalendarDate): SampleTransaction[] {
  const count = Math.floor(random() * 4);
  return Array.from({ length: count }, () => {
    const habit = pick(random, DAILY_HABITS);
    return withText({
      type: "expense",
      amount: rupeesIn(random, habit.rupees),
      category: habit.category,
      date,
      payee: pick(random, habit.payees),
      note: pick(random, habit.notes),
    });
  });
}

function monthlyEntries(month: Month, today: CalendarDate): SampleTransaction[] {
  return MONTHLY.map(({ day, ...entry }) =>
    withText({ ...entry, date: dayInMonth(month, day) }),
  ).filter((entry) => entry.date <= today);
}

/**
 * About three months of realistic transactions up to `today`: salary, rent and bills each
 * month, plus 0–3 everyday spends a day across food, transport, shopping and more. The same
 * `today` and seed always give the same list (DESIGN 11.8).
 */
export function sampleTransactions(today: CalendarDate, seed = 46): SampleTransaction[] {
  const random = seededRandom(seed);
  const samples: SampleTransaction[] = [];
  for (
    let month = addMonths(monthOf(today), -3);
    month <= monthOf(today);
    month = addMonths(month, 1)
  ) {
    samples.push(...monthlyEntries(month, today));
    const lastDay =
      month === monthOf(today) ? dayOfMonth(today) : dayOfMonth(monthBounds(month).last);
    for (let day = 1; day <= lastDay; day += 1)
      samples.push(...dailySpending(random, dayInMonth(month, day)));
  }
  return samples;
}

/** The opening balance the seed sets: ₹25,000 on the first seeded day (FR-9.14). */
export function seedOpeningBalance(today: CalendarDate): { amount: Paise; date: CalendarDate } {
  return { amount: 2_500_000 as Paise, date: monthBounds(addMonths(monthOf(today), -3)).first };
}

/** A bill to create, with its category named rather than identified. */
export type SampleBill = {
  name: string;
  amount: Paise;
  category: string;
  frequency: "monthly" | "quarterly";
  nextDueDate: CalendarDate;
  note?: string;
};

/**
 * A few bills around today (DESIGN 11.8): one overdue, one due in two days and two later, so
 * every bill status shows on screen.
 */
export function sampleBills(today: CalendarDate): SampleBill[] {
  const nextMonth = addMonths(monthOf(today), 1);
  return [
    {
      name: "Electricity",
      amount: 184_000 as Paise,
      category: "Bills",
      frequency: "monthly",
      nextDueDate: addDays(today, 2),
    },
    {
      name: "Broadband",
      amount: 59_900 as Paise,
      category: "Bills",
      frequency: "monthly",
      nextDueDate: addDays(today, -3),
    },
    {
      name: "Netflix",
      amount: 64_900 as Paise,
      category: "Entertainment",
      frequency: "monthly",
      nextDueDate: dayInMonth(nextMonth, 15),
    },
    {
      name: "Health insurance",
      amount: 450_000 as Paise,
      category: "Health",
      frequency: "quarterly",
      nextDueDate: dayInMonth(nextMonth, 28),
      note: "Family floater",
    },
  ];
}

/**
 * A few lending records (DESIGN 11.8): money I lent that's overdue, money I lent with no due
 * date, and money I borrowed, so both directions and the overdue state show on screen.
 */
export function sampleLending(today: CalendarDate): CreateLendingBody[] {
  return [
    {
      person: "Rahul",
      direction: "lent",
      amount: 200_000 as Paise,
      date: addDays(today, -40),
      dueDate: addDays(today, -10),
      note: "Concert tickets",
    },
    { person: "Asha", direction: "lent", amount: 75_000 as Paise, date: addDays(today, -6) },
    {
      person: "Vikram",
      direction: "borrowed",
      amount: 1_000_000 as Paise,
      date: addDays(today, -20),
      dueDate: addDays(today, 40),
    },
  ];
}

/** A sample goal and the contributions it has had, oldest first (DESIGN 11.8). */
export type SampleGoal = {
  goal: CreateGoalBody;
  contributions: { amount: Paise; date: CalendarDate }[];
};

/**
 * Three goals (DESIGN 11.8): one well on its way with a deadline, one just started with none,
 * and one already completed, so the active and completed lists both show something.
 */
export function sampleGoals(today: CalendarDate): SampleGoal[] {
  return [
    {
      goal: {
        name: "Goa trip",
        targetAmount: 2_000_000 as Paise,
        deadline: addDays(today, 60),
        icon: "beach",
        colour: "blue",
      },
      contributions: [
        { amount: 800_000 as Paise, date: addDays(today, -50) },
        { amount: 600_000 as Paise, date: addDays(today, -20) },
      ],
    },
    {
      goal: {
        name: "New laptop",
        targetAmount: 8_000_000 as Paise,
        icon: "laptop",
        colour: "slate",
      },
      contributions: [{ amount: 500_000 as Paise, date: addDays(today, -5) }],
    },
    {
      goal: {
        name: "Emergency fund",
        targetAmount: 1_000_000 as Paise,
        icon: "lifebuoy",
        colour: "orange",
      },
      contributions: [
        { amount: 600_000 as Paise, date: addDays(today, -80) },
        { amount: 400_000 as Paise, date: addDays(today, -40) },
      ],
    },
  ];
}
