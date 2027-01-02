# Redesign of looks and behaviour

**Status:** approved 2027-01-02. **Written:** 2027-01-02. **Picture:** `assets/redesign-mockup.html` on the owner's computer (made-up data, not in the repository). Home changed after that picture: see `assets/redesign-home.html`, version 2. Where the picture and this text differ, this text wins.

## Why

The owner uses Outgo daily and doesn't like how it looks or behaves. The redesign was chosen from pictures, step by step, and covers both.

**Goals**
- A calm, plain app with one big number per page and one clear thing to press.
- Everything you press often is near your thumb.
- Adding an expense stays as quick as today: three taps in total (Add, Next, category) and under 5 seconds.
- One look on phone and laptop, in light and dark.

**Not part of this:** new money features, new kinds of data, bank imports, sounds, vibration.

**It has failed if:** adding is slower, any money figure changes, or something the app can do today is lost without being listed under "What goes away".

## The one rule

**White cards are for reading. The dark part is for pressing.**

- Phone: the dark part is at the bottom, with rounded top corners. It holds that page's main action.
- Laptop: the dark part is the sidebar on the left, with the pages and Add expense.
- Violet buttons are the main action. A page has at most one.
- Pages with nothing to press (Settings, Trash) have no dark part on a phone.

## Look

| Part | Light | Dark |
|---|---|---|
| Page | `#F3F1F8` | `#17171C` |
| Card | `#FFFFFF` | `#222229` |
| Text | `#1C1A22` | `#F4F3F7` |
| Quiet text | `#625F6F` | `#A5A2B2` |
| Empty part of a bar | `#EBE8F3` | `#33323D` |
| Bars | `#7C3AED` | `#A78BFA` |
| Dark part | `#1C1A22` | `#2F2D3B` |
| Raised area in the dark part | `#37343F` | `#444253` |
| Quiet text in the dark part | `#B3B0BF` | `#C3C0D0` |
| Main button, with `#1C1A22` text | `#A78BFA` | `#A78BFA` |
| Delete and overdue | `#C0281B` | `#F98080` |

- Every text and background pair keeps at least 4.5:1 contrast, and bars at least 3:1.
- **Font:** Onest replaces Inter, self-hosted like Inter is. It must have ₹ and same-width digits; if it doesn't, Inter stays.
- **Shape:** cards 22px, the dark part 30px, buttons fully round, at least 44px to touch. No borders or shadows on cards.
- **Icons:** plain line icons in the text colour. The app icon stays as it is.
- Income stays green with a `+`. Red stays only for overdue, delete and form errors.

## Getting around

- **Phone:** the tab bar goes away. Home has four round buttons at the top: History, Reports, Plan, Settings. Every other page has a round Back button. From Reports to Plan you go through Home.
- Back goes to the page you came from, or to Home if you opened the page directly. The phone's own back button does the same.
- **Laptop (768px and up):** a dark sidebar with Home, History, Reports, Plan, Add expense, and Settings at the bottom. It still folds to icons.
- "Transactions" is called **History** on screen. Web addresses don't change.

## Adding an expense

**Phone, full screen, two steps:**
1. **How much?** A big number, Outgo's own keypad in the dark part, and **Next** (off until the amount is valid). Expense or Income is switched at the top.
2. **What was it for?** The amount, the date (Today), "Paid to or note", and the categories as large buttons, most recently used first. **Tapping a category saves.** No Save button.

- "Paid to or note" opens both fields, with the same suggestions as today. Nobody has to touch it.
- After saving: back to the page you were on, with "Food, ₹250 saved" and **Undo** at the top for 6 seconds. Undo moves it to the Trash.
- While saving, further taps do nothing. If saving fails, step 2 stays with everything typed, an error and **Retry**. Retrying never makes a duplicate.
- Back on step 2 returns to step 1 with the amount kept. Close on step 1 leaves without saving.
- The amount is a real input, so a physical keyboard and screen readers work. The phone's own keyboard doesn't open for it.

**Laptop:** one window with the amount, date, note and categories together. Type, then click a category.

## Pages

| Page | Cards | Dark part (phone) |
|---|---|---|
| **Home** | Swipe card, income and money in hand, bills due, overdue lending, where it went, latest 5, backup reminder when due | Add expense |
| **History** | One card per day with its total | Search or filter, + |
| **Search and filter** | Search, categories, from, to | Clear, Show expenses |
| **One expense** | Amount, category, date, paid to, note, delete | Change amount, which becomes Save changes after any change |
| **Reports** | Spent, income and left over; where it went, compared with the month before; last 6 months; the Lending switch | Month, + |
| **Plan** | Bills, goals or lending, with one total | The three-way switch, New, + |
| **One bill, goal or loan** | Amount and progress, history, pause, delete | Pay and Skip, Add money, or Record repayment |
| **New or edit forms** | Amount, then one line per field | Save |
| **Trash** | One card per item, Restore and Delete | none |
| **Categories** | Expense, Income, Built in | New category |
| **Settings** | Rows in groups, as today | none |
| **Sign in, Welcome** | As today, in the new look | Continue with Google; Continue and Skip |

**Home in detail**
- The swipe card has three pages: the month, This week, and Today. It opens on **the month**. Each shows the amount spent and bars: by category for today, by day for the week, by 7-day block for the month (1–7, 8–14, 15–21, 22–28, 29 to the end).
- A week runs Monday to Sunday in the user's timezone.
- "Where it went" and "Latest" follow the chosen page. Where it went shows the 5 biggest categories, then "Everything else".
- When the swipe card scrolls out of view, its amount appears in the dark part above Add expense, and leaves again when the card returns.
- Swiping has a button alternative for keyboards and screen readers. On laptops it is a Month, Week, Day switch.
- **In hand now** is the balance (opening balance plus income, minus spending), and the month's **Income** is beside it. They share one card right under the swipe card, and it doesn't change when swiping.
- Money is counted exactly as Spec Rule 9 says. Lending is included, as on Home today.

**Forms** open as full pages on phones and as windows on laptops. They keep a Save button. Leaving with unsaved changes behaves as it does today. All loading, empty, error and offline states stay, drawn in the new look. Swipe to delete in History stays.

## What goes away

1. The tab bar and the floating + button. Add is on Home, History, Reports and Plan, no longer on Settings, Trash, Categories and single records.
2. Bottom sheets on phones.
3. **Category colours.** Icons are plain, so choosing a colour goes away. Colours already saved stay in the database, unused.
4. The pie chart in Reports, replaced by a list with bars.

## What has to change underneath

- **Server:** `GET /home` also returns spent, bars, categories and latest for today, this week and this month. Nothing else in the API changes, and no stored data changes.
- **Rules to update first, each with its date:**
  - SPEC: FR-4.6, FR-4.9, FR-5.3, FR-5.4, FR-5.14, FR-12.1 to FR-12.5, and a definition of "week" in Rule 14; decisions D-10 and D-24.
  - UI.md: Sections 1.3, 1.5, 1.6, 2, 3, 4, 5, 6 and 7 where they describe the old look.
  - DESIGN: the home endpoint in 6.5, the phone and laptop behaviour in Section 8, the icon colour notes.
- First-load JavaScript stays within 200 KB. It is at 197.15 KB now, so the sheet library should leave before new code grows.

## Approaches

| | How | Good | Not so good |
|---|---|---|---|
| **A. Page by page (chosen)** | Rules, then colours and shared parts, then one page per pull request, straight to `main` | Every step is small, tested and usable | Staging looks mixed for a while |
| B. All at once | One long branch | No mixed look | One huge change that is hard to check and undo |
| C. Hidden switch | Old and new side by side | Can switch back | Two apps to keep working, and too much JavaScript |

**Order:** rules → colours, font and shared parts → getting around and the dark part → Home's server data → Home → Add → History and one expense → Plan and its records → forms → Reports → Settings, Categories, Trash, Sign in, Welcome → a full check on a phone and laptop.

Each step is one GitHub issue and one pull request, and each merge is approved by the owner. The milestone 2 and 3 sign-offs wait until the redesign is done.

## How we know it works

- Existing tests for money, bills, lending and goals pass unchanged, except where they click through a screen that changed.
- New tests cover: saving by tapping a category, no double saves, Undo, a failed save with Retry, the three periods on Home including a week that crosses a month, Back from a directly opened page, and the keypad with a physical keyboard.
- Adding an expense is timed on a phone: under 5 seconds.
- Every page is looked at in light and dark, at phone and laptop size.

## Calls made while writing

Decided by me, easy to change: the font Onest; the name History; weeks starting on Monday; 5 categories and then "Everything else"; "Paid to or note" opening both fields; the sign-offs waiting.
