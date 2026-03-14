# Firestone Roofing CRM - Changelog

## v2.33.0 (February 26, 2026)
### AI Actions Bar Consolidation
- **NEW:** Unified `AIActionsBar` component for job detail views
  - Consolidated scattered AI buttons from Overview, Documents, Materials tabs
  - 7 AI Actions: AI Text, Schedule, Extract Docs, Material PO, Supplement, Review, Coach
  - Shows 4 by default with expand/collapse functionality
  - Floating bar renders at bottom of job views
- **FILES CHANGED:**
  - `frontend/src/components/JobDetailModal.jsx` - AIActionsBar component (line 4436) + export
  - `frontend/src/pages/JobCardPage.jsx` - Added AIActionsBar import and render
  - `frontend/src/App.js` - Added onNavigate prop to JobCardPage
- **TESTED:** ✅ All functionality verified with testing agent

---

## v2.32.0 (February 25, 2026)
### Sidebar Condensing & AI Material Ordering Agent
- **Sales group condensed to 3 items:**
  - Lead Center (combines Lead Carousel, QuickQuote, Door Knocking)
  - Gmail (renamed from Communications)
  - Performance (combines My Performance + Profitability)
- **Build Schedule** moved to standalone top-level tab
- **NEW:** AI Material Ordering Agent with 4-step PO workflow
  - Read Measurements, Check Build List, Calculate + Waste, Generate PO
  - 8 tabs: Setup, Suppliers, Product Catalog, Package Mapping, Orders, Configuration, Activity Log, Analytics

---

## v2.31.0 (February 25, 2026)
### User Profile Dropdown & Sidebar Cleanup
- **NEW:** User Profile Dropdown component
- Removed ADMIN and PROFILE groups from sidebar
- Role-based visibility for admin items

---

## v2.30.0 (February 25, 2026)
### AI Agent Admin Panels Overhaul
- Transformed 8 AI Agent pages from marketing placeholders to functional admin panels
- Added 4 standard tabs: Setup, Configuration, Activity Log, Analytics

---

## v2.29.0 (February 25, 2026)
### AI Review Request Agent
- Full implementation with SMS/email review requests
- Google/Facebook review tracking

---

## Previous Versions
See PRD.md for full history.
