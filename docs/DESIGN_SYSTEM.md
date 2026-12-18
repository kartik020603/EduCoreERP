# EduCore ERP - Design System & UI/UX Standards
## Connected to Google Stitch MCP • Visual Source of Truth

---

## 1. Google Stitch Project & Asset References

The visual architecture and design system for EduCore ERP are managed directly via the Google Stitch MCP integration:

- **Stitch Project Name**: `EduCore ERP - Multi-Tenant Education SaaS`
- **Stitch Project Resource**: `projects/13047035605567962038`
- **Stitch Design System Asset**: `assets/9870980775502571503`
- **Design Theme Configuration**:
  - **Color Mode**: `LIGHT`
  - **Headline Font**: `Plus Jakarta Sans`
  - **Body Font**: `Inter`
  - **Label Font**: `Plus Jakarta Sans`
  - **Corner Roundness**: `ROUND_EIGHT` (8px standard radius)
  - **Primary Custom Accent**: `#1e40af` (Deep Royal Navy)
  - **Secondary Neutral**: `#0f172a` (Slate Deep 900)
  - **Tertiary Accent**: `#059669` (Emerald Green)
  - **Neutral Balance**: `#64748b` (Slate 500)

---

## 2. Generated Screens Catalog (Phase 0)

| Screen Name | Stitch Screen ID | Local Reference Files | Description & Purpose |
| :--- | :--- | :--- | :--- |
| **KIMT - Institution Admin ERP Dashboard** | `0fcc1977d13446efa2cb037cd59367a1` | `docs/stitch_designs/institution_admin_dashboard.html`<br>`docs/stitch_designs/institution_admin_dashboard.png` | Complete operational dashboard for school/institute admin featuring live KPIs, recent fee ledger, attendance widgets, upcoming exams, and quick action bar. |
| **Super Admin Multi-Tenant Platform Dashboard** | `266c8799685e452aa7f8eaca79f30d37` | `docs/stitch_designs/super_admin_dashboard.html`<br>`docs/stitch_designs/super_admin_dashboard.png` | Global platform owner console for managing 48+ tenant institutions, MRR, student seats provisioned, storage utilization, and tenant provisioning. |

---

## 3. Design Tokens & Visual Hierarchy

### 3.1 Color Tokens

| Token | Hex Value | Tailwind Class | Semantic Usage |
| :--- | :--- | :--- | :--- |
| `primary` | `#1e40af` | `bg-blue-800` / `text-blue-800` | Primary buttons, active nav items, brand accents |
| `primary-hover` | `#1d4ed8` | `hover:bg-blue-700` | Primary interactive states |
| `secondary` | `#0f172a` | `bg-slate-900` / `text-slate-900` | High-contrast headers, top-tier badges |
| `background` | `#f8f9ff` | `bg-slate-50/50` | Main canvas background |
| `surface` | `#ffffff` | `bg-white` | Cards, modals, data tables |
| `border` | `#e2e8f0` | `border-slate-200` | Subtle element dividers, table row borders |
| `text-primary` | `#0b1c30` | `text-slate-900` | Primary headings, readable data values |
| `text-muted` | `#64748b` | `text-slate-500` | Secondary labels, timestamps, metadata |
| `success` | `#059669` | `bg-emerald-600` / `text-emerald-700` | 'Paid' badges, high attendance rates, confirmations |
| `warning` | `#d97706` | `bg-amber-600` / `text-amber-700` | 'Pending dues', overdue alerts, trial status |
| `error` | `#ba1a1a` | `bg-red-600` / `text-red-700` | 'Suspended', failed payments, severe alerts |

---

### 3.2 Typography Tokens

```css
/* Display & Headlines */
font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
font-weight: 600, 700;

/* Body, Data Tables & Form Controls */
font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
font-weight: 400, 500, 600;

/* Financials, Receipt Numbers & Code Identifiers */
font-family: 'JetBrains Mono', monospace;
font-variant-numeric: tabular-nums;
```

---

## 4. Component Implementation Standards

1. **Data Tables**:
   - Clean slate-200 borders, alternating subtle hover (`hover:bg-slate-50/80`).
   - Sticky headers for long student/ledger rosters.
   - Standard column alignments: Text (Left), Status/Badges (Center), Numbers & Currency (Right).
   - Built-in search, column filters, and pagination (`Showing 1-10 of X`).

2. **Metric & KPI Cards**:
   - Clean white surface with `rounded-xl border border-slate-200 shadow-sm`.
   - Distinct icon in a soft pastel container (e.g. blue-50 for students, emerald-50 for collections).
   - Prominent large value (`text-2xl font-bold tracking-tight`).
   - Comparative trend badge (`+18.4% MoM` in emerald or red).

3. **Receipts & Invoices**:
   - Dual layout: Standard A4 PDF download + compact receipt print format for thermal/POS or quick printing.
   - Includes institution logo, affiliation details, student admission number, itemized fee heads, watermark, and authorized signature line.
