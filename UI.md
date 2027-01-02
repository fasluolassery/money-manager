# Outgo — UI and UX

This document describes how the app **looks, feels and behaves** for the person using it. `SPEC.md` defines what the app does and `DESIGN.md` how it's built; when this document conflicts with the spec, the spec wins and this document is updated.

## 1. Design principles

> **The redesign (D-24, 2027-01-02) is being built one screen at a time.** This section is the new direction. Sections 2 to 9 describe what the app does now, and each redesign issue changes its own parts of them. The whole design is in `docs/superpowers/specs/2027-01-02-redesign-design.md`.

Every screen, component and animation is checked against these principles. When two of them conflict, the one higher in the list wins.

### 1.1 Fast first

Adding an expense in under 5 seconds (Spec Rule 4) beats every other concern, including looks. Nothing decorative may slow down the Add flow: no blocking animations, no extra taps, no splash screens.

### 1.2 Numbers first

Amounts are the most important thing on any screen.

- An amount is always the largest, clearest text in its area.
- Amounts use **tabular figures**, so digits line up in lists and columns.
- Amounts are never truncated. If space runs out, the label next to the amount shrinks, not the amount.

### 1.3 Plain and calm

**White cards are for reading. The dark part is for pressing.**

- On phones the dark part is at the bottom and holds the screen's main actions; on laptops it is the sidebar. A screen with nothing to press has none on a phone.
- One big number on a screen, and one accent colour: violet.
- Rounded cards on a soft background, with no borders or shadows.
- Every category has an **icon**, in the text colour, chosen by me and changeable. The wireframes in this file use emoji to stand for those icons.
- Copy is warm and plain, never jargon (Section 9).
- **Small celebrations for good moments**: completing a savings goal, settling a lending record, paying a bill on time. Never for spending.

### 1.4 Calm about money

Money is stressful; the app is not.

- Facts are shown neutrally. Spending a lot is shown as a number, not as a warning.
- **Expenses** use normal text colour with no sign. **Income** is green with a `+` sign.
- **Negative figures** (a negative balance or "left over") use normal text colour with a minus sign (−₹2,000), never red (Spec Rule 14).
- Red is used **only** for things that are actually overdue (bills, lending records, goal deadlines), for delete actions, and for form error messages. Never for spending amounts or negative figures.
- The app never shames, scolds or judges.

### 1.5 Comfortable and one-handed

- Comfortable density: fewer items per screen, generous spacing, large touch targets (at least 44×44px).
- On phones, the main actions sit in the bottom half of the screen, within thumb reach. Add, Save and a record's actions are in the dark part at the bottom.
- One clear focus per screen; secondary details are one tap away, not crammed in.

### 1.6 Consistent

The same thing always works the same way:

- Creating and editing always happens on a full page (phone) or in a dialog (laptop).
- Destructive actions always ask for confirmation, or offer Undo when the action can be undone.
- The same component is used for the same job everywhere (one `MoneyInput`, one `CategoryPicker`, one empty-state pattern).

### 1.7 Accessible by default

A practical accessibility baseline (Section 8) is part of every screen from the start, not a later improvement. There is no formal WCAG target or audit in the first version.

## 2. User flows

Each flow lists the steps on a phone. Laptop flows are the same, with dialogs instead of pages and mouse/keyboard instead of touch.

### 2.1 Add an expense (the most important flow)

1. Tap **Add expense** in the dark part at the bottom; it stays there while a page scrolls. The Add page opens.
2. **How much?** The amount is focused, and the app's own keypad is in the dark part. Type the amount and tap **Next**.
3. **What was it for?** Tap a category. That saves; there is no Save button.
4. The page closes; a toast shows "Food, ₹250 saved · Undo".

**Taps:** Add, Next, category: three in all, not counting the amount's digits (Spec Rule 4).

**Details:**

- At the top of both steps, a segmented control switches **Expense | Income**. Expense is selected by default. For income, the second step asks "Where did it come from?".
- **Next** is disabled while the amount is empty or 0. Enter on a keyboard goes on too.
- The categories are large buttons, recently used first (Spec Rule 4). Only categories of the selected type appear.
- The second step also has the amount (tapping it goes back to change it), the date (default today), and **Paid to or note**, which opens both fields. Most saves never touch them.
- **Going back** from the second step returns to the first with the amount kept. **Close** on the first leaves without saving.
- While it saves, the tapped category shows a spinner and nothing else can be tapped. If saving fails, everything stays, with an error toast and **Retry**; tapping a category again works too. Neither makes a second transaction.
- **Undo** in the toast moves the new transaction to the Trash.
- **On a laptop** it is one window with the amount, date, **Paid to or note** and categories together, without the keypad: type, then click a category. Enter moves from the amount to the first category. Clicking a category without an amount says "Enter an amount first".

### 2.2 Edit or delete a transaction

1. Tap a row in History. Its page opens: the amount, then a line each for category, date, paid to (paid by, for income) and note, then **Delete**.
2. Tap a line to change it. **Change amount** opens the app's keypad on phones, and **Done** closes it. After any change the button says **Save changes**; when something is missing it is off and says what. Switching between Expense and Income clears the category and shows the ones to pick from.
3. **Delete** closes the page and shows "Moved to Trash · Undo".

**Shortcuts:**

- **Touch:** swipe a row left; **Delete** shows behind it. Letting go past 40% of the row's width deletes it with the same Undo toast, and before that the row goes back.
- **Mouse:** hovering a row shows a **⋯** menu with Edit and Delete.
- Every shortcut is also reachable without gestures (through the transaction's page), for keyboard and screen reader users.

**Bill and lending transactions** can't be swiped. Tapping one opens a read-only page with a link to Plan's Bills or to its lending record (Spec Rule 9).

### 2.3 First run

1. **Sign in with Google** on `/sign-in`.
2. **Welcome** screen: "Hi Save", the detected timezone (changeable), opening balance (default ₹0) and its date. **Continue** or **Skip** (Spec Rule 13).
3. **Home** with a friendly empty state: an illustration, "Let's track your first expense", and a large **Add your first expense** button that opens the Add page.
4. After the first transaction, Home shows its normal content.

### 2.4 Pay a bill

1. On Home, the **Bills due** card lists upcoming and overdue bills. Tap **Pay** on one.
2. A dialog shows the amount, prefilled and editable (Spec Rule 7).
3. Tap **Pay bill**.
4. Toast: "Electricity paid · Undo". If it was paid on or before its due date, the small celebration plays (Section 6.4).

**Undo** undoes the cycle (Spec Rule 7, History and undo).

### 2.5 Record a repayment

1. **Plan → Lending**, tap a record.
2. Tap **Add repayment**. The amount defaults to the remaining amount.
3. Change it for a partial repayment, then tap **Save**.
4. If the record is now settled: a celebration and "All settled with Rahul".

### 2.6 Add money to a goal

1. **Plan → Goals**, tap a goal.
2. Tap **Add money**, type the amount, tap **Save**.
3. The progress bar animates to the new value. If the goal is now complete: a celebration and "Goa trip complete!"; the goal moves to Completed.

### 2.7 Check this month's spending

1. Home opens on **Spent in November**. Swipe its card, or press a dot, for this week and today; **Where it went** and **Latest** follow.
2. Tap the month's card. Reports opens for the current month (Spec Rule 12).

## 3. Wireframes

Low-fidelity layouts: they fix **what goes where**, not colours or exact sizes (Section 4). Phone sketches are about 375px wide. Cards that have nothing to show (e.g. no overdue bills) are hidden, not shown empty.

### 3.1 Home (phone)

```text
┌────────────────────────────────────┐
│ Hi Save             (⇄)(◔)(▦)(⚙︎)  │  History, Reports, Plan, Settings
│                                    │
│ ┌────────────────────────────────┐ │
│ │       Spent in November        │ │  swipe: month, week, today
│ │           ₹18,450              │ │  ← biggest number on screen
│ │   █                            │ │
│ │   █     ▆            ▂         │ │
│ │  1–7  8–14  15–21  22–28  29–30│ │
│ └────────────────────────────────┘ │
│              ●  ○  ○               │  a button each
│ ┌────────────────────────────────┐ │
│ │ In hand now  Income in November│ │
│ │ ₹42,300      +₹55,000          │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ Bills due                      │ │
│ │ 🧾 Electricity  in 2 days [Pay]│ │
│ │ 🧾 Internet     overdue   [Pay]│ │  overdue in alert colour
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ Overdue lending                │ │
│ │ 🤝 Rahul owes you      ₹2,000  │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ Where it went         November │ │
│ │ ██████████ ██████ ███ ██       │ │
│ │ 🍔 Food            ₹6,200  34% │ │
│ │ 🏠 Rent            ₹5,000  27% │ │
│ │ …                              │ │
│ │    Everything else ₹2,100  11% │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ Latest                 See all │ │
│ │ 🍔 Swiggy      Today     ₹350  │ │
│ │ 💼 Salary      1 Nov  +₹55,000 │ │
│ │ …                              │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ ⤓ Time for a backup  [Download]│ │
│ └────────────────────────────────┘ │
├────────────────────────────────────┤
│ (          Add expense           ) │  the dark part
└────────────────────────────────────┘
```

**The period card** is three pages side by side: this month, this week and today. It opens on the month, and the next page's edge shows that there is more. Its bars are the month's blocks of days, the week's days, or today's biggest categories. The dots under it do the same as swiping. **Where it went** and **Latest** follow the chosen period; **In hand now** and the month's income don't change. Once the card has scrolled out of view, its label and amount are in the dark part, above Add expense.

Tapping the month's card opens Reports for this month (flow 2.7). The four round buttons lead to the other sections, and stay while Home's figures load.

Every other page has a round **Back** button before its title. It returns to the page I came from, or to Home if I opened the page directly. Switching Plan's tabs isn't a step for Back.

### 3.2 Add page (phone)

```text
┌──────────────────────────────┐   ┌──────────────────────────────┐
│ (✕) [ Expense | Income ]     │   │ (‹) [ Expense | Income ]     │
│                              │   │ ┌──────────────────────────┐ │
│                              │   │ │           ₹250           │ │  tap to change
│          How much?           │   │ │ Date                     │ │
│            ₹250              │   │ │ (Today) Yesterday  Pick… │ │
│                              │   │ │ ( Paid to or note    ⌄ ) │ │
│                              │   │ └──────────────────────────┘ │
├──────────────────────────────┤   │       What was it for?       │
│     1        2        3      │   │ ┌────────────┐┌────────────┐ │
│     4        5        6      │   │ │ 🍔 Food    ││ 🚌 Transp… │ │  recent first;
│     7        8        9      │   │ └────────────┘└────────────┘ │  a tap saves
│     .        0        ⌫      │   │ ┌────────────┐┌────────────┐ │
│ (           Next           ) │   │ │ 🛍️ Shopping││ 🏠 Rent    │ │
└──────────────────────────────┘   │ └────────────┘└────────────┘ │
   the dark part                   └──────────────────────────────┘
```

Both steps scroll when the screen is short, such as a phone held sideways, so Next and the last category can always be reached. On a laptop both are in one window (flow 2.1).

### 3.3 History (phone)

```text
┌────────────────────────────────────┐
│ (‹) History                     🗑  │  Trash
│ ┌────────────────────────────────┐ │
│ │ Today             ₹1,250 spent │ │  one card per day, with its total
│ │ 🍔 Swiggy               ₹350   │ │  ← swipe left: Delete
│ │ 🛍️ Amazon               ₹900   │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ Yesterday         ₹1,920 spent │ │
│ │ 🚌 Uber                 ₹120   │ │
│ │ 🧾 Electricity  [Bill]  ₹1,800 │ │  badge, not swipeable
│ └────────────────────────────────┘ │
│ …                    loads more ⟳  │
├────────────────────────────────────┤
│ ( 🔍 Search or filter (2) )   (＋) │  how many filters are on
└────────────────────────────────────┘

┌──────────────────┐ ┌──────────────────┐
│ (‹) Search and   │ │ (‹) Edit         │
│     filter       │ │ [Expense|Income] │
│ ┌──────────────┐ │ │ ┌──────────────┐ │
│ │ Search       │ │ │ │    Amount    │ │
│ └──────────────┘ │ │ │    ₹350      │ │
│ ┌──────────────┐ │ │ └──────────────┘ │
│ │ Category     │ │ │ ┌──────────────┐ │
│ │ (🍔 Food) …  │ │ │ │ Category  ⌄  │ │
│ └──────────────┘ │ │ │ Date      ›  │ │
│ ┌──────────────┐ │ │ │ Paid to      │ │
│ │ From       › │ │ │ │ Note         │ │
│ │ To         › │ │ │ └──────────────┘ │
│ └──────────────┘ │ │      Delete      │
├──────────────────┤ ├──────────────────┤
│ (Clear) ( Show  )│ │ ( Change amount )│
│         expenses │ │  or Save changes │
└──────────────────┘ └──────────────────┘
```

Trash is reached from the button in the header. **Search or filter** opens a page with the search, one category and a date range. **Clear** empties them, and nothing changes in the list until **Show expenses**. Picking a start after the end, or an end before the start, keeps the new date and clears the other. On laptops the same button is beside the title, and both pages are windows.

### 3.4 Reports (phone)

```text
┌────────────────────────────────────┐
│ Reports                            │
│ ‹ November 2026 ›  Lending [on ●]  │  month picker and toggle; beside the title on laptops
│                                    │
│ ┌────────────────────────────────┐ │
│ │ Spent     Income     Left over │ │
│ │ ₹18,450   +₹55,000   +₹36,550  │ │
│ └────────────────────────────────┘ │
│                                    │
│          ◔ pie chart               │
│                                    │
│ By category                        │
│ 🍔 Food                    ₹6,200  │
│    34%                     ▲ ₹400  │  vs same days last month
│ 🏠 Rent                    ₹5,000  │
│    27%                        ─    │
│ 🚌 Transport               ₹2,100  │
│    11%                     ▼ ₹300  │
│ …                                  │
│                                    │
│ Last 6 months                      │
│   ▁ ▃ ▅ ▂ ▆ ▄   bar chart          │
│  Jun … Nov                         │
├────────────────────────────────────┤
│ (          Add expense           ) │
└────────────────────────────────────┘
```

Comparison arrows are neutral grey: more spending is not shown as bad (Section 1.4). Categories with spending only in the same days last month come last in the list, at ₹0 and 0%; the pie chart leaves them out.

The month picker's ‹ and › stop at the earliest month with data and at the current month (Spec Rule 5); at either end that arrow is disabled. Charts and numbers follow Section 4.10.

### 3.5 Plan (phone)

```text
┌────────────────────────────────────┐
│ (‹) Plan                           │
│                                    │
│ Bills:                             │
│ ┌────────────────────────────────┐ │
│ │     Due in the next 14 days    │ │  each list starts with its total
│ │            ₹2,799              │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ 🧾 Internet  overdue    ₹999   │ │
│ │ 🧾 Electricity 12 Nov  ₹1,800  │ │
│ │ 🧾 Insurance paused    ₹2,400  │ │  muted
│ └────────────────────────────────┘ │
│                                    │
│ Goals:                             │
│ ┌────────────────────────────────┐ │
│ │    Saved so far · ₹14,000      │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ 🏖️ Goa trip                    │ │
│ │ █████████████████████░░░░░░░░░ │ │
│ │ ₹14,000 of ₹20,000  ₹6,000 to go · 45 days left │ │
│ └────────────────────────────────┘ │
│                                    │
│ Lending:                           │
│ ┌────────────────────────────────┐ │
│ │  Coming back to you · ₹2,000   │ │
│ └────────────────────────────────┘ │
│ [All | Lent | Borrowed]            │
│ [Open | Settled]                   │  one row on laptops
│ ┌────────────────────────────────┐ │
│ │ 🤝 Rahul owes you   ₹2,000     │ │
│ │ ██████████████████░░░░░░░░░░░░ │ │
│ │ ₹3,000 of ₹5,000               │ │
│ └────────────────────────────────┘ │
├────────────────────────────────────┤
│ [   Bills   |  Goals  |  Lending ] │  the switch
│ (       ＋ New            )  (＋)  │  New adds to the open tab; ＋ adds an expense
└────────────────────────────────────┘
```

**The totals**

- **Due in the next 14 days:** every bill due by then, overdue ones included. Paused bills don't count.
- **Saved so far:** what all the goals have saved, completed ones included.
- **Coming back to you:** what is left on everything I lent. With **Borrowed** chosen it is **You still owe**. Open or Settled doesn't change it.

The round **＋** always adds a transaction (Spec Rule 4). **＋ New** beside it adds a bill, goal or lending record. On a phone held sideways the switch and the buttons share one row. On laptops the switch is under the page's title and **＋ New** beside it.

### 3.6 Detail screens (phone)

Bill, goal and lending details share one layout:

```text
┌────────────────────────────────────┐
│ (‹)                         [Edit] │
│ ┌────────────────────────────────┐ │
│ │ 🧾 Electricity      in 2 days  │ │
│ │ ₹1,800                         │ │  the main amount, in `title`
│ │ Monthly, next due 12 Nov       │ │
│ │ ┌───────────┐ ┌───────────┐    │ │
│ │ │    Pay    │ │   Skip    │    │ │  main actions
│ │ └───────────┘ └───────────┘    │ │
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ History            Undo latest │ │
│ │ 12 Oct   Paid     ₹1,750       │ │
│ │ 12 Sep   Skipped               │ │
│ └────────────────────────────────┘ │
│ [Pause bill]          Delete bill  │
└────────────────────────────────────┘
```

### 3.7 Settings (phone)

```text
┌────────────────────────────────────┐
│ Settings                           │
│                                    │
│ Money                              │
│   Opening balance    ₹10,000  ›    │
│   Categories                  ›    │
│ App                                │
│   Theme                  Light ›   │
│   Timezone       Asia/Kolkata  ›   │
│ Data                               │
│   Download backup             ⤓    │
│ Account                            │
│   Log out                          │
│   Log out of all devices           │
│ Danger zone                        │
│   Delete account                   │  alert colour
│                                    │
│          Version 0.3.0             │  caption, text-muted
└────────────────────────────────────┘
```

Each group is a card of rows (`GroupCard`), with its title above it.

### 3.8 Laptop layout

```text
┌──────────────┬──────────────────────────────────────────────────┐
│ Outgo        │                                                  │
│              │  Hi Save                                         │
│ ⌂ Home       │  ┌──────────────────────┐ ┌──────────────────────┐│
│ ⇄ History    │  │ [Month| Week | Day ] │ │ Bills due            ││
│ ◔ Reports    │  │  Spent in November   │ │ Electricity  [Pay]   ││
│ ◫ Plan       │  │  ₹18,450   █ ▆ ▂     │ │ Internet     [Pay]   ││
│(＋Add expense)│  └──────────────────────┘ └──────────────────────┘│
│              │  ┌──────────────────────┐ ┌──────────────────────┐│
│              │  │ In hand now   Income │ │ Latest               ││
│              │  ├──────────────────────┤ │ …                    ││
│              │  │ Where it went        │ │                      ││
│ ⚙︎ Settings   │  └──────────────────────┘ └──────────────────────┘│
└──────────────┴──────────────────────────────────────────────────┘
```

This is the wide layout (`lg` and up, Section 4.8): a sidebar, and cards in two columns. On laptops a **Month, Week, Day** switch in the period card takes the place of swiping. The sidebar is the laptop's dark part (Section 1.3): slim rows with thin icons, a `panel-raised` highlight on the open section, **Add expense** under the daily sections, and Settings at the bottom. Pages inside a section (a bill, goal or lending record, the Trash, Categories) keep their Back button. A button beside the name folds it to a strip of icons and back; the choice is remembered on the device (`localStorage`), and while folded each icon shows its name on hover. History becomes a table with columns for date, category, paid to, note and amount; each day's date and what was spent show once, beside the day's rows, and clicking anywhere in a row opens it. Between `md` and `lg` (tablets, small laptop windows) the sidebar is used with the phone's single-column cards and list.

### 3.9 Sign-in and welcome (phone)

```text
┌────────────────────────────────────┐   ┌────────────────────────────────────┐
│                                    │   │ Hi Save                            │
│            [app icon]              │   │ Let's set up your starting point.  │
│              Outgo                 │   │                                    │
│                                    │   │ Opening balance                    │
│   Know exactly where your          │   │ ┌────────────────────────────────┐ │
│   money goes.                      │   │ │ ₹ 0                            │ │
│                                    │   │ └────────────────────────────────┘ │
│        [ illustration ]            │   │ As of                              │
│                                    │   │ [Today] [Yesterday] [Pick a date]  │
│                                    │   │                                    │
│ ┌────────────────────────────────┐ │   │ Timezone: Asia/Kolkata    [Change] │
│ │  G  Continue with Google       │ │   │                                    │
│ └────────────────────────────────┘ │   │ ┌────────────────────────────────┐ │
│                                    │   │ │           Continue             │ │
│                                    │   │ └────────────────────────────────┘ │
│                                    │   │            Skip for now            │
└────────────────────────────────────┘   └────────────────────────────────────┘
          Sign-in                                     Welcome
```

### 3.10 Bill form

```text
┌────────────────────────────────────┐
│              ───                   │
│ New bill                           │
│ Name          [ Electricity      ] │
│ Amount        [ ₹ 1,800          ] │
│ Category      [ 🧾 Bills       ▾ ] │  expense categories only
│ Repeats       [ Monthly | 3 months]│
│ Next due      [ 12 Nov 2026     📅]│
│ Note          [                  ] │
│ ┌────────────────────────────────┐ │
│ │             Save               │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
```

### 3.11 Goal form

```text
┌────────────────────────────────────┐
│              ───                   │
│ New goal                           │
│ Icon          [ 🏖️ ]  tap to pick  │
│ Name          [ Goa trip         ] │
│ Target        [ ₹ 20,000         ] │
│ Deadline      [ optional        📅]│
│ ┌────────────────────────────────┐ │
│ │             Save               │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
```

### 3.12 Lending form

```text
┌────────────────────────────────────┐
│              ───                   │
│ New lending record                 │
│ [ I lent | I borrowed ]            │
│ Person        [ Rahul            ] │  autocomplete
│ Amount        [ ₹ 5,000          ] │
│ Date          [Today] [Yesterday]  │
│ Due date      [ optional        📅]│
│ Note          [                  ] │
│ ┌────────────────────────────────┐ │
│ │             Save               │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
```

### 3.13 Trash (phone)

```text
┌────────────────────────────────────┐
│ (‹) Trash                          │
│ Items are deleted for good after   │
│ 30 days.                           │
│ ┌────────────────────────────────┐ │
│ │ 🍔 Swiggy      ₹350            │ │
│ │ Deleted today · 30 days left   │ │
│ │          [Restore] [Delete]    │ │  Delete asks to confirm
│ └────────────────────────────────┘ │
│ ┌────────────────────────────────┐ │
│ │ 🚌 Uber        ₹120            │ │
│ │ Deleted 3 Nov · 22 days left   │ │
│ │          [Restore] [Delete]    │ │
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
```

### 3.14 Category settings (phone)

```text
┌────────────────────────────────────┐
│ (‹) Categories                     │
│ Expense                            │
│ ┌────────────────────────────────┐ │
│ │ 🍔 Food                     ›  │ │  tap: rename, icon, delete
│ │ 🚌 Transport                ›  │ │
│ │ …                              │ │
│ └────────────────────────────────┘ │
│ Income                             │
│ ┌────────────────────────────────┐ │
│ │ 💼 Salary                   ›  │ │
│ │ 💰 Other income             ›  │ │
│ └────────────────────────────────┘ │
│ Built-in                           │
│ ┌────────────────────────────────┐ │
│ │ 🤝 Lending           🔒         │ │  can't be edited
│ └────────────────────────────────┘ │
├────────────────────────────────────┤
│ (        ＋ Add category         ) │  the dark part
└────────────────────────────────────┘
```

### 3.15 Stale edit

When a save or delete is rejected because the record changed on another device (Spec Rule 9):

```text
┌────────────────────────────────────┐
│ This was changed on another device │
│ Reload to see the latest version.  │
│                          [Reload]  │
└────────────────────────────────────┘
```

Shown as an error toast that stays until dismissed. The form keeps what I typed until I reload, so I can copy anything I need. **Reload** closes the form and shows the latest version behind it.

## 4. Design tokens

Tokens are the only source of colours, sizes and shapes. They are defined once as CSS variables in the shadcn/ui theme (`apps/web/src/styles.css`) and used through Tailwind classes. **Components never hard-code a hex value, pixel size or shadow.**

### 4.1 Colour

Semantic tokens: components use the meaning (`income`, `alert`), never the raw colour.

| Token              | Light     | Dark      | Used for                                         |
| ------------------ | --------- | --------- | ------------------------------------------------ |
| `background`       | `#F3F1F8` | `#17171C` | app background                                   |
| `surface`          | `#FFFFFF` | `#222229` | cards, dialogs, fields                           |
| `surface-muted`    | `#EBE8F3` | `#33323D` | second buttons, switches between tabs, hovered rows, the empty part of a bar |
| `border`           | `#E2DEEB` | `#3A3945` | input borders, dividers                          |
| `text`             | `#1C1A22` | `#F4F3F7` | main text, **expense amounts**                   |
| `text-muted`       | `#625F6F` | `#A5A2B2` | labels, dates, secondary text                    |
| `primary`          | `#7C3AED` | `#A78BFA` | bars, active tab, links, focus ring              |
| `primary-foreground` | `#FFFFFF` | `#1C1A22` | text on `primary`                              |
| `primary-soft`     | `#EDE9FE` | `#372C57` | selected tile, "upcoming" badge                  |
| `action`           | `#A78BFA` | `#A78BFA` | the main button                                  |
| `action-foreground` | `#1C1A22` | `#1C1A22` | text on `action`                                |
| `panel`            | `#1C1A22` | `#2F2D3B` | the dark part (Section 1.3)                      |
| `panel-raised`     | `#37343F` | `#444253` | a raised area or second button on `panel`        |
| `panel-text`       | `#F4F3F7` | `#F4F3F7` | text on `panel`                                  |
| `panel-muted`      | `#B3B0BF` | `#C3C0D0` | secondary text on `panel`                        |
| `income`           | `#13733A` | `#4ADE80` | **income amounts only**, with a `+` sign         |
| `alert`            | `#C0281B` | `#F98080` | **overdue items**, delete actions, form error messages |
| `alert-soft`       | `#FDF0EF` | `#3A1F22` | background of overdue badges                     |

**Rules (Section 1.4):**

- Expense amounts use `text`. They are never red.
- `income` is used only for income amounts.
- `alert` is used only for overdue items, delete actions (Delete, Delete account) and form error messages.
- Negative figures (a negative balance or "left over") use `text` with a minus sign, never `alert` (Spec Rule 14).
- "Upcoming" is not a problem, so it uses `primary-soft`, not `alert`.

**Chart palette** (confetti, in this order; the pie chart uses each category's own icon colour, Section 4.10): violet `#8B5CF6`, teal `#14B8A6`, amber `#F59E0B`, pink `#EC4899`, sky `#0EA5E9`, lime `#84CC16`, orange `#F97316`, slate `#64748B`. Red and green are deliberately left out so charts never look like "bad" and "good" money. Categories beyond the 8 largest are grouped into one slice called "Everything else" in the pie chart (not "Other", which is a real default category). The category list below the chart always shows every category.

**Icon colours** (categories and goals, on an `IconTile`): nine fixed colours, listed so that neighbours are easy to tell apart, also with colour-blind vision. Red is left out, because it's reserved for overdue items, delete actions and errors. The tile behind an icon is its colour at 12% on the surface.

| Token           | Light     | Dark      |
| --------------- | --------- | --------- |
| `icon-violet`   | `#7C3AED` | `#9B7CF8` |
| `icon-orange`   | `#C2570C` | `#EA7A2F` |
| `icon-teal`     | `#00897B` | `#12AD9B` |
| `icon-plum`     | `#A21CAF` | `#CB62DC` |
| `icon-amber`    | `#A16A00` | `#C8940A` |
| `icon-pink`     | `#DB2777` | `#EC5FA5` |
| `icon-blue`     | `#2563EB` | `#5B8FF5` |
| `icon-green`    | `#4D8A1F` | `#66B03F` |
| `icon-slate`    | `#64748B` | `#94A3B8` |

Every icon colour has at least 3:1 contrast against its tile in both themes, checked by a test.

**On the dark part,** the class `on-panel` gives `background`, `surface`, `text`, `primary` and the others the panel's colours, so a component looks right there without knowing where it is.

**Contrast:** every text token meets WCAG AA (4.5:1) on everything it's written on, and bars have at least 3:1, in both themes. `theme-contrast.test.ts` checks it (Section 8).

### 4.2 Typography

- **Font:** Inter (variable), self-hosted with `@fontsource-variable/inter`. It has the ₹ sign and digits of one width, which a replacement must have too. Not loaded from Google Fonts, so no third-party requests (Spec Rule 10).
- **Amounts** always use tabular figures (Tailwind `tabular-nums`), so digits line up (Section 1.2).
- Sizes are in `rem`, so the app respects the device's text size setting.

| Style      | Size / line height | Weight   | Used for                                  |
| ---------- | ------------------ | -------- | ----------------------------------------- |
| `amount-hero` | 72 / 80         | Semibold | the amount being typed on the Add page; smaller when it's too long for its space |
| `amount-xl`| 48 / 56            | Semibold | a form's big amount                       |
| `display`  | 40 / 44            | Semibold | the hero number on Home; smaller when the amount is too long for its card |
| `title`    | 24 / 32; 28 / 36 on laptops | Semibold | screen titles, the main amount on a record's page |
| `heading`  | 18 / 26            | Semibold | card and section headings, totals          |
| `body`     | 16 / 24            | Regular  | body text, list rows, **all inputs**      |
| `label`    | 14 / 20            | Medium   | field labels, buttons, tabs               |
| `caption`  | 12 / 16            | Regular  | dates, hints, badges                      |

The three largest styles have tighter letter spacing, −0.03 to −0.04em.

Inputs are never smaller than 16px; iOS zooms in on smaller inputs.

### 4.3 Spacing and layout

A 4px scale: `1` = 4px, `2` = 8, `3` = 12, `4` = 16, `5` = 20, `6` = 24, `8` = 32, `10` = 40, `12` = 48.

| Use                         | Phone | Laptop |
| --------------------------- | ----- | ------ |
| Screen side padding         | 16    | 24     |
| Card padding                | 16    | 20     |
| Gap between cards           | 16    | 24     |
| Minimum list row height     | 56    | 48     |
| Minimum touch target        | 44×44 | 44×44  |
| Maximum content width       | —     | 1120   |

### 4.4 Shape

| Token          | Radius | Used for                               |
| -------------- | ------ | -------------------------------------- |
| `radius-sm`    | 8px    | chips, badges, small inputs            |
| `radius-md`    | 12px   | inputs, category tiles                 |
| `radius-lg`    | 22px   | cards, dialogs                         |
| `radius-sheet` | 30px   | top corners of the dark part           |
| `radius-full`  | pill   | buttons, avatars, toggles              |

### 4.5 Elevation

- **Light theme:** cards are flat, with no border and no shadow; they stand out by being lighter than the page. Messages and popovers float above the page, so they have a border and a soft shadow. The dark part has no shadow. Dialogs have the largest shadow over a 40% black backdrop.
- **Dark theme:** no shadows. Higher layers use a lighter surface (`surface` above `background`, `surface-muted` above `surface`).

### 4.6 Icons and illustrations

- **UI icons:** Lucide, 20px in content and buttons, 24px in the round Add button, 2px stroke; 18px in the sidebar with a 1.75px stroke, to match its small labels. Icon-only buttons always have an accessible label.
- **Category and goal icons:** our own two-tone set of 44 icons, drawn on a 24px grid: a large soft shape with solid details, both in the icon's colour (Section 4.1). They're shown with `IconTile` and look the same on every device. The path data lives in `apps/web/src/components/icon-tile/icon-paths.ts`; a new icon follows the same style.
- **Illustrations:** unDraw SVGs, recoloured to `primary`, stored in `apps/web/src/assets/illustrations/` and loaded only on the screens that use them. They're decorative (empty `alt`), always next to text that says the same thing.

Illustrations appear in:

| Where                                   | Message (exact text in Section 9.3)       |
| --------------------------------------- | ----------------------------------------- |
| Sign-in                                 | the sign-in tagline                       |
| Home, first run                         | first run                                 |
| Transactions, empty                     | transactions, empty                       |
| Search or filters with no results       | search, no results                        |
| Bills, Goals, Lending tabs, empty       | one invitation each                       |
| Trash, empty                            | trash, empty                              |
| Page failed to load                     | unexpected error                          |
| Page not found (404)                    | page not found                            |

### 4.7 App icon

- A white **₹** symbol, centred on a `primary` (`#7C3AED`) rounded square, drawn as one SVG (`apps/web/public/icon.svg`).
- The ₹ takes about 60% of the icon's height and sits inside the central safe zone, so Android's maskable crop (circle, squircle) never cuts it.
- Exported from the same SVG: the favicon, the 192px and 512px PWA icons, and a maskable 512px icon with extra padding (DESIGN 8.7).
- It's a placeholder that's good enough to ship; it can be replaced later without code changes.

### 4.8 Breakpoints and layouts

Tailwind's default breakpoints, with exactly three layouts:

| Width                | Layout   | Navigation                         | Content                                                        |
| -------------------- | -------- | ---------------------------------- | -------------------------------------------------------------- |
| below 768px          | Phone    | round buttons on Home, Back, the dark part at the bottom | one column of cards; transaction list as rows (UI 3.1–3.7)    |
| 768–1023px (`md`)    | Medium   | dark sidebar with Add               | one column of cards, centred; transaction list as rows         |
| 1024px and up (`lg`) | Wide     | dark sidebar with Add               | two columns of cards; transactions as a table (UI 3.8)         |

- **Two columns in the wide layout:** Home (UI 3.8), Reports (totals and charts on the left, the category list on the right), Goals and Lending (cards two per row). Detail pages, the Bills tab, the Trash and Settings stay one column; detail pages, the Trash and Settings are at most 672px wide and centred, so labels and values stay close.
- **Phones held sideways:** the phone layout, with the dark part no taller than 90px, because so little of the page shows at once.
- Content never grows wider than 1120px (Section 4.3); wider screens add space around it.
- Form pages become centred dialogs from `md` up (Section 5.3, `ResponsiveDrawer`).
- Layout depends only on width, never on the device type.
- **Wording used across SPEC.md, DESIGN.md, this document and the issues:** "on phones" means the phone layout (below `md`) and "on laptops" means `md` and up, unless a sentence names the wide layout (`lg`). The exception is **input behaviour**, which follows the input method, not the width: swipe gestures and the number keypad apply to touch input, hover menus to a mouse.

### 4.9 Navigation icons

Lucide icons, the same on Home's round buttons and in the sidebar:

| Section / action | Icon             |
| ---------------- | ---------------- |
| Home             | `house`          |
| History          | `arrow-left-right` |
| Reports          | `chart-pie`      |
| Plan             | `calendar-check` |
| Settings         | `settings`       |
| Add              | `plus`           |

In the sidebar the open section's row has `panel-raised` behind it and `panel-text` on it. The others use `panel-muted`.

### 4.10 Charts and numbers in charts

- **Axis labels** use a compact Indian format, with at most one decimal and no trailing `.0`: ₹950, ₹18.5K, ₹1.2L (lakh), ₹1.5Cr (crore). Produced by `formatRupeesCompact` in `packages/shared/src/money.ts`.
- **Tooltips, labels next to slices and the category list** always use the full format from Spec Rule 14 (₹18,450).
- **Month labels** on the bar chart: `Nov`; when the 6 months span two years, `Nov '26`.
- **Pie chart:** a ring with the month's total in the middle; largest slice first, each in its category's icon colour (Section 4.1), so it matches the category's tile everywhere; "Everything else" is `text-muted`. Two categories may share a colour, so slices have a gap between them and their names in the tooltip; the category list next to it is the accessible text version (Section 8).
- **Bar chart:** one bar per month in `primary`; the current month is drawn the same as the others, never highlighted as "good" or "bad".
- **Dark theme:** the same palette, except slate becomes `#94A3B8` so it stays visible; every slice and bar keeps at least 3:1 contrast with `surface`, checked when the theme is built.
- **Empty data:** a chart with nothing to show is replaced by its `EmptyState`, never drawn as an empty circle or blank axes.

### 4.11 App identity

| Item | Value |
| --- | --- |
| Name | **Outgo** (Spec Rule 1, D-27) |
| Short name | **Outgo**, under the icon on a phone's home screen |
| Tagline | "Know exactly where your money goes." (Section 9.3) |
| App icon | Section 4.7 |
| Browser tab title | the page first, then the app: `Reports · Outgo`, `Electricity · Outgo` for a detail screen; Home is just `Outgo` |
| Browser and status bar colour | matches the app background: `#F3F1F8` in light, `#17171C` in dark (Section 4.1). It follows the theme chosen in Settings, not only the device's setting |
| What the browser and libraries draw | scrollbars, radio buttons and toasts follow the same chosen theme |
| Splash screen (installed app) | the app icon on the light background colour, generated from the manifest; nothing extra |
| Version | shown at the bottom of Settings as "Version 0.3.0", from the release version (DESIGN 10.7) |

If the name changes, every row here, the manifest, the Google consent screen (DESIGN 7.5), and the GitHub repository's description and `money-manager` topic change together. Renaming the repository itself is optional and separate.

## 5. Components and their states

All components live in `apps/web/src/components/` and are built on shadcn/ui (DESIGN 8.2), using exactly the primitives mapped in Section 5.5. A screen never re-implements something a component below already does.

### 5.1 Screen states

Every screen and card that loads data handles all of these:

| State          | Shown as                                                                 |
| -------------- | ------------------------------------------------------------------------ |
| **Loading**    | skeleton placeholders shaped like the content, only if loading takes **more than 300ms** (no flicker on fast loads) |
| **Refreshing** | the current data stays on screen; no skeleton, no spinner                |
| **Empty**      | `EmptyState` with illustration, message and an action where one makes sense (Section 4.6) |
| **Error**      | `ErrorState` with **Retry** and the request id (DESIGN 9.5)              |
| **Offline**    | the offline banner on top of whatever was last shown (Spec Rule 3)       |

### 5.2 Interaction states

| State        | Look                                                                  |
| ------------ | --------------------------------------------------------------------- |
| Hover        | laptop only: slightly darker or lighter surface                       |
| Pressed      | scales to 97% (Section 6)                                             |
| Focus        | 2px `primary` ring with a 2px gap, in the `background` colour, shown for keyboard focus only. `styles.css` gives it to every control that doesn't draw its own; rows, tabs and the sidebar draw it inside their edge. **Text fields** have no gap: their border turns `primary` (`alert` when refused) and 1px thicker, because a field shows its focus on every tap. The Add page's amount has no box, so its `primary` caret shows the focus |
| Disabled     | 50% opacity, no hover or press effect, still readable by screen readers |
| Selected     | `primary-soft` background, `primary` border, a check mark             |
| Busy (action in progress) | the button shows a small spinner in place of its label and ignores further taps |

A spinner is used **only** inside a busy button. Everything else uses skeletons.

### 5.3 Component inventory

**Money and data**

- **`Amount`**: the only way an amount is displayed. Handles ₹ formatting and signs exactly as Spec Rule 14: `+` and the `income` colour for income; no sign for expenses and totals; `+` or `−` in normal colour for "left over"; `−` in normal colour for a negative balance. Tabular figures; sizes match the type styles (Section 4.2).
- **`PeriodCard`**: Home's spending for the month, the week or today, with **`Bars`** (Section 3.1). Bars are `primary` on `surface-muted`, against the largest one; screen readers get each bar's name and amount.
- **`BigAmount`**: a page's main figure, a small label over a big centred amount; **`TotalCard`** is a card with one, at the top of each Plan list.
- **`SplitBar`**: one bar split by category, above the list with the same amounts, so screen readers skip it.
- **`MoneyInput`**: ₹ prefix, native decimal keyboard (`inputmode="decimal"`), Indian digit grouping shown live as you type, converts to paise (DESIGN 8.5). On the Add page and a transaction's page it is `amount-hero`, centred and without a box.
- **`AmountKeypad`**: the app's own number keys, in the dark part of the Add page and of a transaction's page, so the phone's keyboard stays away (`inputmode="none"`) and nothing jumps. Keys are 60px tall. A key that would give a third decimal or more than ₹1,00,00,000 does nothing. The amount is still a real field: a keyboard types into it, and screen readers hear the new amount after each key.
- **`CategoryTile`** and **`CategoryPicker`**: `IconTile` above the name; 4 per row on phones; at least 72px tall; selected state from 5.2. Names longer than the tile end with "…"; the full name is the tile's accessible label. The picker orders by recent use (Spec Rule 4). On the Add page the categories are larger buttons, 2 per row, with the whole name beside the icon, because a tap there saves (Section 3.2).
- **`TransactionRow`**: category `IconTile`, title (payee, or category name if no payee), subtitle (category, unless it's the title, · note), `Amount` on the right, an optional source badge. Swipe-to-delete with touch input (UI 2.2).
- **`IconTile`**: a category's or goal's icon (22px) on a 36px tile of its colour, `radius-sm`; `lg` (28px on 48px, `radius-md`) next to a detail page's heading and in forms. Hidden from screen readers, because the name is always next to it.
- **`ProgressBar`**: for goals and lending; a full-width `primary` fill on a `primary-soft` track, with the value as text under it, and what's left on the right.
- **`Badge`**: `upcoming` (`primary-soft`), `overdue` (`alert-soft` with `alert` text), `paused` (`surface-muted`), source badges `Bill` / `Lending` (`surface-muted`).

**Inputs**

- **`TextField`** and **`TextArea`**: label above, error message below in `alert`, a character counter near the limit, using the limits in Spec Rule 9.
- **`DateField`**: quick chips **Today** and **Yesterday**, plus **Pick a date**, which opens a calendar. A date that may lie ahead, such as a bill's next due date, has no Yesterday chip. Future dates are disabled where the spec forbids them (Spec Rule 4). The calendar marks today in the user's timezone, not the device's (Spec Rule 9).
- **Lines of a card**: on a transaction's page and in Search and filter, a field is one line: its label on the left, what it holds on the right. Text is typed in place; **`DateRow`** opens the calendar, and a pick closes it.
- **`Autocomplete`**: for payee and person; built on shadcn/ui's Command; suggestions appear under the field, when it is empty or while I type, never just because a filled field got the focus.
- **`SegmentedControl`**: choosing one value from two or three: Expense / Income, I lent / I borrowed, Open / Settled, Monthly / 3 months. Switching between the Plan screen's panels uses Tabs instead (Section 5.5).
- **`IconPicker`**: for a category's or goal's icon and colour (Section 5.4).

**Containers**

- **`ResponsiveDrawer`**: a **Dialog**: a page of its own below the `md` breakpoint, with a round **Back** button beside its title (the Add page has **Close** or **Back** beside Expense | Income instead), and a centred window from `md` up (Section 4.8). Every create and edit form uses it (Section 1.6). A form taller than the screen scrolls under its title, and closing returns focus to the control that opened it. On a phone, the form's actions (`SheetSubmit`: the main button, and Delete under it when editing) are the dark part at the bottom; the fields scroll behind it, it stays above the keyboard, and nothing sits under the gesture bar. **Going back** (Android's back button, or the browser's) closes what is open on top, such as a calendar, a form or a confirmation, and never leaves the page under it.
- **`PageFrame`**: every page in the app: Back (Section 3.1), the title, a corner for a small action such as Trash or Edit, and the page's main actions, which are in the dark part on phones and beside the title on laptops. Titles are always at the same height, in `heading` on phones and `title` on laptops. On the Plan lists, **`PlanLayout`** adds the tabs: above the actions on phones, under the title on laptops.
- **`BottomPanel`**: the dark part at a phone's bottom (Section 1.3), under the scrolling page. It reaches up 30px, so the page shows behind its round corners, and clears the gesture bar. Each page brings its own, so a leaving page takes it along and two are never shown.
- **`AddButton`**: Add expense in the dark part: wide on its own, or a round ＋ beside other actions. Laptops have it in the sidebar.
- **`SectionCard`**: a card with its heading, and an optional action, inside it, so cards side by side start at the same height.
- **`GroupCard`**: a small title over a card of rows with dividers, for Settings and Categories. Rows reach the card's edges.
- **`Card`**: `surface`, `radius-lg`, card padding (Section 4.3). A tappable card shows the pressed state. Cards beside each other have the same height, and their amount uses `heading`.
- **`ConfirmDialog`**: a title saying what will happen, a sentence on the consequence, a destructive button labelled with the action ("Delete bill", never just "OK"), and **Cancel**, which has focus by default.

**Feedback**

- **`Toast`**: sonner. At the top on phones, top right on laptops, under the page's title and its actions. 4 seconds, or 6 seconds when it has an action (Undo, Retry).
- **`EmptyState`**, **`ErrorState`**, **`OfflineBanner`** (above the page, never over it), **`Skeleton`**.
- **`EditButton`** and **`RecordPlaceholder`**: Edit in the corner of a record's page, and that page while its record loads, can't load or is gone ("This bill doesn't exist." with a way to its list).

**Buttons**

| Variant       | Look                                   | Used for                                  |
| ------------- | -------------------------------------- | ----------------------------------------- |
| `primary`     | `primary` background                   | the one main action on a screen or form   |
| `secondary`   | `surface-muted` background             | other actions                             |
| `ghost`       | no background                          | low-priority actions, icon buttons        |
| `destructive` | `alert` background                     | the final confirming button in `ConfirmDialog`, and Delete account |
| `danger-ghost` | no background, `alert` text           | buttons that start a delete: Delete in an edit form or on a transaction's page, Delete on a Trash row |

A screen or form has **at most one** `primary` button.

### 5.4 Icon picker

**`IconPicker`** chooses a category's or goal's icon and colour:

- Opens in a `ResponsiveDrawer`: the 9 colours first, then all 44 icons in labelled groups: Food & drink, Transport, Home & bills, Shopping, Health, Fun, Money & work, Goals & more. Tiles are at least 44×44px.
- Each tap applies straight away, and the icons show in the chosen colour; **Done** closes it. The current icon and colour are shown selected (Section 5.2).
- The groups live in `apps/web/src/components/icon-picker/icon-groups.ts`. A test checks that they hold every icon exactly once.

### 5.5 shadcn/ui primitives

Every app component and UI need maps to **exactly one** shadcn/ui primitive, so the same job always looks and behaves the same way. shadcn/ui copies a component's source into `apps/web/src/components/ui/`; each one is restyled to the tokens in Section 4 when it's added.

| App component or need | shadcn/ui primitive |
| --- | --- |
| Every button (Section 5.3, Buttons) | Button |
| `ResponsiveDrawer` | Dialog: `DialogPage` below `md`, `DialogContent` from `md` up |
| `ConfirmDialog` | AlertDialog |
| `TextField`, `TextArea`, `MoneyInput` | Input or Textarea, with Label |
| `DateField` | Calendar inside a Popover |
| `Autocomplete` (payee, person), the timezone picker | Command inside a Popover: a searchable list |
| `SegmentedControl` | ToggleGroup, single selection |
| Plan screen panels (Bills, Goals, Lending) | Tabs |
| Lending toggle in Reports | Switch |
| `RadioGroup` (theme choice in Settings, what to do with a deleted category's transactions) | none: native radio buttons, which already give the right keyboard and screen reader behaviour without another library (DESIGN 10.10) |
| ⋯ menus on rows and detail screens | DropdownMenu |
| `ProgressBar` | Progress |
| `Badge`, `Card`, `Skeleton` | Badge, Card, Skeleton |
| Transactions table in the wide layout (Section 4.8) | Table |
| `Toast` | Sonner |
| Charts (Section 4.10) | Chart, shadcn/ui's wrapper around Recharts, so chart colours come from the tokens |
| Labels on icon-only buttons, for mouse users | Tooltip (the button still has an accessible name, Section 8). The folded sidebar's links use the browser's own `title` instead |
| `AmountKeypad`, `IconPicker`, `CategoryTile`, `CategoryPicker`, `TransactionRow`, `IconTile`, `Amount`, `EmptyState`, `ErrorState`, `OfflineBanner` | no single primitive: built from the ones above with Tailwind and tokens |

**Rules:**

- **Add a shadcn/ui primitive only when a screen needs it,** and add it to this table in the same pull request (DESIGN 15.3).
- **Never build by hand** anything this table lists: no custom button, dialog, menu, input, toggle, tooltip or table.
- **shadcn/ui's Sheet (a side panel) and Drawer (a bottom sheet) aren't used.** Forms open through `ResponsiveDrawer`.
- **One primitive per job:** if a need seems to fit two rows, the table decides; if it fits none, add a row before building.

## 6. Motion

Motion is **subtle**: quick, small movements that explain what just happened (something appeared, moved, was removed or saved). Decoration is reserved for celebrations.

### 6.1 Libraries

- **Motion** (the `motion` package, formerly Framer Motion) for all animation in React: presence (enter/exit), layout changes in lists, drag (swipe to delete), springs.
  - Uses `LazyMotion` with `m` components, and loads its feature bundle asynchronously, so Motion is not part of the first page load.
- **sonner** animates toasts.
- **canvas-confetti** for big celebrations, loaded only when a celebration plays.

### 6.2 Motion tokens

| Token        | Duration | Used for                                       |
| ------------ | -------- | ---------------------------------------------- |
| `instant`    | 100ms    | press feedback                                 |
| `fast`       | 150ms    | hover, fades, tab cross-fades                  |
| `base`       | 200ms    | dialogs, list insert/remove, badges            |
| `moderate`   | 250ms    | detail screen slide-in                         |
| `slow`       | 500ms    | progress bars, number count-ups                |

- **Entering:** ease-out, `cubic-bezier(0.2, 0, 0, 1)`.
- **Exiting:** ease-in, `cubic-bezier(0.4, 0, 1, 1)`, at 75% of the entering duration, so things leave faster than they arrive.
- **Springs** (selection pops, drag release): stiffness 400, damping 30. No visible bounce beyond a slight overshoot.
- Durations live in one file (`apps/web/src/lib/motion.ts`) and are never hard-coded in components.

### 6.3 What animates

| Element                     | Animation                                                              |
| --------------------------- | ---------------------------------------------------------------------- |
| Buttons, cards, tiles       | scale to 97% while pressed (`instant`)                                 |
| Switching tabs              | cross-fade (`fast`)                                                    |
| Opening a detail screen     | slide in 16px from the right with a fade (`moderate`); back reverses it |
| Form page on a phone        | rises 24px with a fade (`base`); going back is instant                 |
| Dialog                      | fade and scale from 96% (`base`)                                       |
| Category tile selected      | small spring pop (100% → 106% → 100%) and the check mark fades in      |
| List item added             | fades in and expands into place (`base`)                               |
| List item removed           | collapses out (`base`); neighbours slide up smoothly                   |
| Swipe to delete             | follows the finger; releasing past 40% of the row width deletes, otherwise it springs back |
| Amount after an action      | counts to the new value (`slow`), **only after something I did**, never on page load |
| Progress bar                | fills to the new value (`slow`)                                        |
| Sidebar folding             | its width changes (`base`) while the labels fade; instant with reduced motion |
| Skeleton                    | gentle pulse, 1.5s per cycle                                           |
| Toast                       | sonner's slide and fade                                                |

### 6.4 Celebrations

| Moment                            | Celebration                                                   |
| --------------------------------- | ------------------------------------------------------------- |
| Savings goal completed            | **confetti burst** (~1.2s) in the chart palette, then the message |
| Lending record settled            | **confetti burst**, then the message                          |
| Bill paid on or before its due date | a **check mark** drawing itself in the toast (~400ms)       |

Celebrations play once, never block the screen, and can't be triggered by spending.

### 6.5 Rules

- **Never in the way:** an animation never delays input or data. Saving doesn't wait for the form to close; I can tap during any animation.
- **The Add flow has no decorative motion** (Section 1.1): only the page opening. The second step appears at once.
- **Performance:** only `transform` and `opacity` are animated (Motion's layout animations use transforms). Animations must stay smooth on a mid-range Android phone.
- **Reduced motion:** when the device's "reduce motion" setting is on (`prefers-reduced-motion`, applied globally with Motion's `MotionConfig reducedMotion="user"`):
  - movement is replaced by instant changes or short fades (at most `fast`)
  - no confetti: the celebration shows as a static check mark and message
  - no count-ups: numbers change instantly
  - skeletons don't pulse

## 7. Feedback

Every change I make gets visible feedback. There is **no vibration and no sound**: feedback is visual only.

### 7.1 Undo or confirm

**Undo when the action can be reversed; confirm only when it can't, or when it removes a lot at once.**

| Action                                           | Feedback                                   |
| ------------------------------------------------ | ------------------------------------------ |
| Save a new transaction                           | toast "Food, ₹250 saved", or the payee's name when there is one · **Undo** (moves it to the Trash) |
| Edit a transaction                               | toast "Expense updated" / "Income updated" |
| Delete a transaction (form or swipe)             | toast "Moved to Trash" · **Undo** (restores) |
| Restore from the Trash                           | toast "Restored"                           |
| Create or edit a category, bill, goal or lending record | toast "Food saved", "Electricity saved", "Goa trip saved", "Lending record saved" |
| Pay a bill                                       | toast "Electricity paid" · **Undo** (undoes the cycle) |
| Skip a bill cycle                                | toast "Electricity skipped this time" · **Undo** |
| Pause / resume a bill                            | toast "Electricity paused" / "Electricity resumed" |
| Add, edit or delete a repayment                  | toast "Repayment saved" / "Repayment updated" / "Repayment deleted" |
| Add, edit or delete a contribution               | toast "Added to Goa trip" / "Contribution updated" / "Contribution deleted" |
| Change a setting (opening balance, timezone, theme) | toast "Settings saved"                  |
| Download backup                                  | toast "Backup downloaded"                  |
| **Delete permanently** from the Trash            | **ConfirmDialog**                          |
| **Delete a bill, goal or lending record**        | **ConfirmDialog**, saying what else is removed or kept |
| **Delete a category** that is in use             | **ConfirmDialog** with the "move to" picker |
| **Undo the latest bill cycle** from its history  | **ConfirmDialog**                          |
| **Log out of all devices**                       | **ConfirmDialog**                          |
| **Delete account**                               | typed confirmation phrase (Spec Rule 10), then toast "Account deleted" on the sign-in screen |
| Save or delete rejected as stale                 | error toast "This was changed on another device" · **Reload** (Section 3.15) |

### 7.2 Toasts

- At the top of the screen, so a toast never covers Save, the keyboard or the dark part (Section 5.3).
- One toast at a time; a new one replaces the old one.
- Short, past-tense messages naming the thing: "Electricity paid", not "Operation successful" (Section 9).
- 4 seconds, or 6 seconds when it has an action; hovering or touching it pauses the timer.
- Errors use the same toast with **Retry** where it applies (DESIGN 9.5), and stay until dismissed.
- A toast works while a form is open: its buttons can be used, and using them never closes the form. Only **Reload** on a stale edit does (Section 3.15).

### 7.3 Inline feedback

- Field errors appear under the field as soon as I leave it, or when I tap Save (not while typing).
- When the server refuses a field, its error appears under it and the field gets the focus back, ready to correct.
- Busy buttons show a spinner and ignore extra taps (Section 5.2), so nothing is submitted twice.
- After a change, the affected numbers update in place with the count-up from Section 6.3.

### 7.4 Celebrations

See Section 6.4. A celebration is always followed by a toast or message saying what happened, so it isn't only visual.

## 8. Accessibility baseline

No formal WCAG target or audit in the first version. Instead, every screen meets this baseline, checked manually as part of the definition of done:

| Area             | Rule                                                                         |
| ---------------- | ---------------------------------------------------------------------------- |
| Contrast         | text tokens meet 4.5:1 on their backgrounds (Section 4.1)                    |
| Colour alone     | never the only signal: income also has `+`, overdue also has the word "overdue" |
| Labels           | every input has a visible label; every icon-only button has an accessible name |
| Keyboard         | everything works with the keyboard; focus is visible (Section 5.2); form pages and dialogs trap focus and return it on close |
| Touch targets    | at least 44×44px (Section 4.3); small-looking controls get a larger invisible tap area; calendar days are 44px wide |
| Text size        | `rem` sizes; layouts still work at 200% text size; only the bottom tab labels stop growing, at 14px, so all five fit |
| Gestures         | every gesture has a non-gesture alternative (Section 2.2)                    |
| Motion           | the reduced-motion rules in Section 6.5                                      |
| Charts           | every chart has the same numbers available as text (the category list next to it); the chart itself is hidden from screen readers and skipped by the Tab key |
| Structure        | one `h1` per screen, headings in order, lists marked up as lists             |

shadcn/ui's components (built on Radix) handle most of the focus and keyboard behaviour; custom components must match them.

## 9. Copy and tone

### 9.1 Voice

**Friendly and plain.** Short sentences, everyday words, talking to me as "you".

- Light humour only in empty states and celebrations. Never in errors, confirmations or anything about money owed.
- My first name only in the Home and welcome-screen greetings ("Hi Save").
- **No emoji in text.** Emoji appear nowhere in the app.
- Neutral about money (Section 1.4): describe, never judge. "You spent ₹18,450 this month", never "You overspent".

### 9.2 Rules

- **Buttons say what they do:** "Save", "Pay bill", "Delete goal", never "OK", "Submit" or "Yes".
- **Toasts name the thing in the past tense:** "Electricity paid", "Moved to Trash".
- **Errors say what happened and what to do next,** without blame or technical words: "Couldn't save. Check your connection and try again." Never "Error 500" or "Invalid input". Error messages are written once, in the error catalogue (DESIGN 9.6), and library error text is never shown.
- **Confirmations state the consequence:** "Delete Goa trip? Its 6 contributions will be deleted too. This can't be undone."
- **Sentence case** everywhere ("Bills due", not "Bills Due").
- **Glossary words** from SPEC.md: "lending record", never "loan" or "debt"; "Trash", never "bin".
- **Numbers and dates** follow Spec Rule 14. Relative dates where they're clearer: "Today", "Yesterday", "in 2 days", "3 days overdue".

### 9.3 Examples

| Situation                    | Text                                                    |
| ---------------------------- | ------------------------------------------------------- |
| Home greeting                | "Hi Save"                                               |
| First run                    | "Let's track your first expense"                        |
| Transactions, empty          | "Nothing here yet. Your expenses will show up here."     |
| Search, no results           | "No matches. Try a different search."                   |
| Bills tab, empty             | "No bills yet. Add one and we'll remind you before it's due." |
| Goals tab, empty             | "Saving for something? Add a goal to track it."         |
| Lending tab, empty           | "No lending yet. Lent or borrowed money? Keep track here." |
| Trash, empty                 | "Trash is empty"                                        |
| Bill overdue badge           | "3 days overdue"                                        |
| Goal completed               | "Goa trip complete!"                                    |
| Lending record settled       | "All settled with Rahul"                                |
| Save failed                  | "Couldn't save. Check your connection and try again."   |
| Request timed out            | "That took too long. Check your connection and try again." |
| Unexpected error             | "Something went wrong. Try again in a moment."          |
| Page not found               | "This page doesn't exist."                              |
| Sign-in failed               | "Couldn't sign you in. Try again."                      |
| Update available             | "A new version is ready." · **Reload**                  |
| Offline banner               | "You're offline. Changes won't save until you're back." |
| Backup reminder              | "It's been a while since your last backup."             |
| Delete account confirmation  | "Type 'delete my account' to permanently delete your account and all your data." |
| Stale edit                   | "This was changed on another device. Reload to see the latest version." |
| Sign-in tagline              | "Know exactly where your money goes."                   |
