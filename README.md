

![SailDash - Next.js Dashboard Preview](./banner.png)

## Architecture & End-to-End Flow

This project combines a **Next.js App Router** dashboard with a **Natural Language Analytics** pipeline and a **PostgreSQL Database Explorer**. The LLM is strictly limited to translating English questions into validated JSON—all SQL queries are built safely on the server using discovered schema identifiers and parameterized values.

### System Flow Diagram

```mermaid
flowchart TD
    User["User (Browser)"] --> Home["src/app/(admin)/page.tsx (Server Component)"]

    subgraph HomePage["Home Dashboard"]
        Home -->|"Loads initial table state"| ExplorerLoader["src/lib/data-explorer.ts: loadExplorerState()"]
        ExplorerLoader -->|"connectPostgres()"| PgPool["src/lib/postgres.ts (pg Pool)"]
        PgPool <-->|"SQL: information_schema + SELECT"| Postgres[("PostgreSQL (Docker: SAIL)")]
        ExplorerLoader -->|"Props: rows, columns, filters"| ExplorerUI["src/components/database/DatabaseExplorer.tsx"]
        Home -->|"Mounts"| AskUI["src/components/nlp/AskYourData.tsx"]
    end

    subgraph NlpPipeline["Natural Language Analytics Flow"]
        AskUI -->|"1. POST /api/nlp/query { question }"| ApiRoute["src/app/api/nlp/query/route.ts"]
        ApiRoute -->|"2. answerExpenditureQuestion(question)"| NlpCore["src/lib/nlp-query.ts"]
        NlpCore -->|"3. parseQuestion() -> requestGemini() / OpenAI"| LLM["LLM Provider (Gemini / OpenAI)"]
        LLM -->|"4. Raw JSON { intent, filters, groupBy, sort, limit }"| Validator["5. validateParsedQuery()"]
        Validator -->|"6. executeAnalyticsQuery()"| SchemaCheck["discoverColumns() via information_schema"]
        SchemaCheck -->|"7. Case-insensitive filter check & PLANT_ALIASES"| PgPool
        PgPool -->|"8. Parameterized Aggregate / Group SQL"| Postgres
        Postgres -->|"9. Compact Result Rows"| Formatter["10. visualizationFor() + formatCurrencyINR()"]
        Formatter -->|"11. JSON { parsedQuery, result, visualization, explanation }"| AskUI
        AskUI -->|"12. Renders Structured Query + KPI / Bar Chart"| User
    end
```

### Step-by-Step Sequence (NLP Query)

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant UI as AskYourData.tsx
    participant API as /api/nlp/query
    participant NLP as nlp-query.ts
    participant LLM as Gemini / OpenAI
    participant DB as PostgreSQL

    U->>UI: Types "Total travel expenditure in Bokaro during 2025?"
    UI->>API: POST { question }
    API->>NLP: answerExpenditureQuestion(question)
    NLP->>LLM: System prompt + allowed intents/fields + question
    LLM-->>NLP: JSON { intent, filters, groupBy, sort, limit }
    NLP->>NLP: validateParsedQuery() (whitelist intents, fields, limits)
    NLP->>DB: discoverColumns() from information_schema.columns
    NLP->>DB: Verify filter values (ILIKE + PLANT_ALIASES fallback)
    NLP->>DB: Execute parameterized SQL (SUM/AVG/MAX/MIN/GROUP BY)
    DB-->>NLP: Aggregated numeric/row result
    NLP-->>API: { parsedQuery, result, visualization, explanation }
    API-->>UI: HTTP 200 JSON
    UI-->>U: Displays Structured Query card + ₹22.57 Lakh KPI / Chart
```

---

### Detailed Step-by-Step Breakdown

#### Flow A: Natural Language Analytics (`AskYourData`)
1. **Home Page Mount ([src/app/(admin)/page.tsx](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/app/(admin)/page.tsx)):**
   Renders `<AskYourData />` above `<DatabaseExplorer />`.
2. **User Input & Submission ([src/components/nlp/AskYourData.tsx](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/components/nlp/AskYourData.tsx)):**
   Stores the user's question (or pre-filled example pill) and sends `POST /api/nlp/query` with `{ question }`. Manages loading and error states.
3. **API Gateway ([src/app/api/nlp/query/route.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/app/api/nlp/query/route.ts)):**
   Validates that `question` is a string and delegates to `answerExpenditureQuestion(question)`. Catches errors and returns clean JSON `{ error }` responses without exposing SQL or stack traces.
4. **LLM Question Parsing ([src/lib/nlp-query.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/lib/nlp-query.ts) — `parseQuestion` & `requestGemini`):**
   - Rejects empty questions.
   - Selects the provider (`gemini` or `openai`) from `LLM_PROVIDER` / model name.
   - Sends only the question and the allowed vocabulary (`INTENTS` and `NLP_FIELDS`) to the model.
   - For Gemini, `requestGemini` automatically falls back across healthy models (`gemini-3.6-flash`, `gemini-3.5-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-flash-latest`) if a model returns `429`, `500`, or `503`.
5. **Runtime Validation (`validateParsedQuery`):**
   - Normalizes intent and field aliases (e.g., `total` → `total_expense`, `category` → `expense_category`).
   - Whitelists `intent`, `filters`, `groupBy`, `sort` (`asc`/`desc`), and `limit` (`1–50`).
   - Rejects unsupported intents or malformed payloads before any database call.
6. **Schema Discovery (`discoverColumns`):**
   Obtains a pooled client via `getPool()` ([src/lib/postgres.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/lib/postgres.ts)) and queries `information_schema.columns` for `DATABASE_TABLE` (default `records`, configured to `expense_records`). Maps canonical fields to real column names (e.g., `category` ↔ `expense_category`).
7. **Filter Verification & Safe SQL Execution (`executeAnalyticsQuery`):**
   - Checks each requested filter value against the database using `ILIKE` (and `PLANT_ALIASES` such as `Bokaro` → `Plant A` if needed). Throws a friendly error if no matching value exists.
   - Builds application-owned, parameterized SQL (`$1, $2, ...`) using `LOWER("col"::text) = LOWER($n)` for text filters and `=` for numeric fields (`year`, `amount`).
   - Runs the appropriate aggregate (`SUM`, `AVG`, `MAX`, `MIN`), `GROUP BY` comparison/trend, or `SELECT * ... LIMIT` query.
8. **Formatting & Visualization Hint (`visualizationFor` & `formatCurrencyINR`):**
   Maps the intent to `kpi`, `bar`, `donut`, `line`, `horizontalBar`, or `table`, formats currency in INR (`₹`, `Lakh`, `Cr`), and returns `{ parsedQuery, result, visualization, explanation }` to the client.
9. **Dashboard Rendering (`AnswerCard` in `AskYourData.tsx`):**
   Displays the natural-language summary, the **Structured Query** breakdown (`intent`, `filters`, `groupBy`), and either a large KPI value or proportional horizontal bars.

#### Flow B: Direct Table View (`DatabaseExplorer`)
1. **Server-Side Load ([src/app/(admin)/page.tsx](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/app/(admin)/page.tsx)):**
   Reads URL `searchParams` (`search`, `category`, `status`, `sortBy`, `sortDirection`, `pageSize`, `table`) and calls `loadExplorerState(searchParams)`.
2. **Query Builder ([src/lib/data-explorer.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/lib/data-explorer.ts)):**
   Connects via `connectPostgres()` ([src/lib/postgres.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/lib/postgres.ts))—which also unwraps Node `AggregateError` into a clean error if Postgres is offline—discovers available tables and columns, and returns paginated rows, total count, and distinct filter options.
3. **Interactive GET Form ([src/components/database/DatabaseExplorer.tsx](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/components/database/DatabaseExplorer.tsx)):**
   Renders the table and filter controls inside a `<form method="get">` so every search, filter, or sort action updates the URL and triggers a fresh server render.

---

### Module Connection Map

| File | Role | Called By | Calls / Connects To |
| :--- | :--- | :--- | :--- |
| [src/app/(admin)/page.tsx](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/app/(admin)/page.tsx) | Home page Server Component | Next.js App Router | `loadExplorerState`, `AskYourData`, `DatabaseExplorer` |
| [src/components/nlp/AskYourData.tsx](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/components/nlp/AskYourData.tsx) | NLP question input & answer UI | `Home` | `POST /api/nlp/query` |
| [src/app/api/nlp/query/route.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/app/api/nlp/query/route.ts) | REST endpoint for NLP queries | `AskYourData.tsx` | `answerExpenditureQuestion` |
| [src/lib/nlp-query.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/lib/nlp-query.ts) | LLM parsing, validation & SQL execution | `/api/nlp/query` | Gemini / OpenAI API, `getPool()` |
| [src/lib/data-explorer.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/lib/data-explorer.ts) | Table discovery, filtering & pagination | `Home` | `connectPostgres()` |
| [src/lib/postgres.ts](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/lib/postgres.ts) | Shared `pg` connection pool & safety checks | `nlp-query.ts`, `data-explorer.ts` | PostgreSQL (`DATABASE_URL`) |
| [src/components/database/DatabaseExplorer.tsx](file:///Users/rahulsharma/Documents/Antigravity%20Apps/SAIL/free-nextjs-admin-dashboard-main/src/components/database/DatabaseExplorer.tsx) | Interactive table & URL-based filters | `Home` | `GET /` (URL `searchParams`) |

---

### Configuration (`.env`)

- `DATABASE_URL`: PostgreSQL connection string (e.g., `postgresql://postgres:postgres@localhost:5432/postgres`). Ensure the Docker container is running (`docker start SAIL`).
- `DATABASE_TABLE`: Target table name (defaults to `records`; set to `expense_records` in `.env`).
- `LLM_PROVIDER`: `gemini` or `openai` (inferred from model name when omitted).
- `GEMINI_API_KEY` / `GEMINI_MODEL`: Server-side Gemini key and model ID (e.g., `gemini-3.6-flash`).
- `OPENAI_API_KEY` / `OPENAI_MODEL`: Server-side OpenAI key and model ID (defaults to `gpt-4o-mini`).

## Installation

### Prerequisites

To get started with SailDash, ensure you have the following prerequisites installed and set up:

* Node.js 18.x or later (recommended to use Node.js 20.x or later)

### Cloning the Repository

Clone the repository using the following command:

```bash
git clone https://github.com/SailDash/free-nextjs-admin-dashboard.git
```

> Windows Users: place the repository near the root of your drive if you face issues while cloning.

1. Install dependencies:

   ```bash
   npm install
   # or
   yarn install
   ```

   > Use `--legacy-peer-deps` flag if you face peer-dependency error during installation.

2. Start the development server:

   ```bash
   npm run dev
   # or
   yarn dev
   ```

## Components

SailDash is a pre-designed starting point for building a web-based dashboard using Next.js and Tailwind CSS. The template includes:

* Sophisticated and accessible sidebar
* Data visualization components
* Profile management and custom 404 page
* Tables and Charts(Line and Bar)
* Authentication forms and input elements
* Alerts, Dropdowns, Modals, Buttons and more
* Can't forget Dark Mode 🕶️

All components are built with React and styled using Tailwind CSS for easy customization.

## Feature Comparison

### Free Version

* 1 Unique Dashboard
* 30+ dashboard components
* 50+ UI elements
* Basic Figma design files
* Community support

### Pro Version

* 7 Unique Dashboards: Analytics, Ecommerce, Marketing, CRM, SaaS, Stocks, Logistics (more coming soon)
* 500+ dashboard components and UI elements
* Complete Figma design file
* Email support

To learn more about pro version features and pricing, visit our [pricing page](https://SailDash.com/pricing).

## Changelog

### Version 2.3.0 - [April 28, 2026]

- **New Feature**: Added **AI Dashboard** with token usage and revenue tracking.
- **New Feature**: Added **Sales Dashboard** with retention and multi-channel analytics.
- **New Feature**: Added **Finance Dashboard** with cashflow and balance management.
- **New Feature**: Introduced **6 New Layout variations** for improved UI flexibility.
- **Enhancement**: Integrated **Advanced Data Visualization** with 7+ new chart types.

### Version 2.2.3 - [March 15, 2026]

* update ESLint configuration and dependencies; upgrade Next.js to version 16.1.6

### Version 2.2.2 - [December 30, 2025]

* Fixed date picker positioning and functionality in Statistics Chart.


### Version 2.1.0 - [November 15, 2025]

* Updated to Next.js 16.x
* Fixed all reported minor bugs

### Version 2.0.2 - [March 25, 2025]

* Upgraded to Next.js 16.x for [CVE-2025-29927](https://nextjs.org/blog/cve-2025-29927) concerns
* Included overrides vectormap for packages to prevent peer dependency errors during installation.
* Migrated from react-flatpickr to flatpickr package for React 19 support

### Version 2.0.1 - [February 27, 2025]

#### Update Overview

* Upgraded to Tailwind CSS v4 for better performance and efficiency.
* Updated class usage to match the latest syntax and features.
* Replaced deprecated class and optimized styles.

#### Next Steps

* Run npm install or yarn install to update dependencies.
* Check for any style changes or compatibility issues.
* Refer to the Tailwind CSS v4 [Migration Guide](https://tailwindcss.com/docs/upgrade-guide) on this release. if needed.
* This update keeps the project up to date with the latest Tailwind improvements. 🚀

### v2.0.0 (February 2025)

A major update focused on Next.js 16 implementation and comprehensive redesign.

#### Major Improvements

* Complete redesign using Next.js 16 App Router and React Server Components
* Enhanced user interface with Next.js-optimized components
* Improved responsiveness and accessibility
* New features including collapsible sidebar, chat screens, and calendar
* Redesigned authentication using Next.js App Router and server actions
* Updated data visualization using ApexCharts for React

#### Breaking Changes

* Migrated from Next.js 14 to Next.js 16
* Chart components now use ApexCharts for React
* Authentication flow updated to use Server Actions and middleware

[Read more](https://SailDash.com/docs/update-logs/nextjs) on this release.

### v1.3.4 (July 01, 2024)

* Fixed JSvectormap rendering issues

### v1.3.3 (June 20, 2024)

* Fixed build error related to Loader component

### v1.3.2 (June 19, 2024)

* Added ClickOutside component for dropdown menus
* Refactored sidebar components
* Updated Jsvectormap package

### v1.3.1 (Feb 12, 2024)

* Fixed layout naming consistency
* Updated styles

### v1.3.0 (Feb 05, 2024)

* Upgraded to Next.js 14
* Added Flatpickr integration
* Improved form elements
* Enhanced multiselect functionality
* Added default layout component

## License

SailDash Next.js Free Version is released under the MIT License.

## Support
If you find this project helpful, please consider giving it a star on GitHub. Your support helps us continue developing and maintaining this template.

