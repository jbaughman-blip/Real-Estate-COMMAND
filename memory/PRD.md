# Firestone Roofing CRM - Product Requirements Document

## Version: 2.33.0
Last Updated: February 26, 2026

---

## Recent Updates

### v2.33.0 (Feb 26, 2026) - Consolidated AI Actions Bar
- **NEW FEATURE:** Unified AI Actions Bar in Job Views
  - Created `AIActionsBar` component in `JobDetailModal.jsx`
  - Consolidated all AI-related buttons from Overview, Documents, and Materials tabs into a single floating bar
  - **7 AI Actions:** AI Text, Schedule, Extract Docs, Material PO, Supplement, Review, Coach
  - Shows 4 actions by default with expand button to reveal all 7
  - Renders at the bottom of both:
    - `JobDetailModal.jsx` (modal view)
    - `JobCardPage.jsx` (full page view)
  - Material PO action stores job data in sessionStorage and navigates to AI Material Ordering Agent
  - Color-coded buttons with hover states and loading indicators
  - Responsive design with horizontal scrolling on smaller screens
- **TESTED:** ✅ All 7 actions functional, expand/collapse working, navigation working

### v2.32.0 (Feb 25, 2026) - Sidebar Condensing & AI Material Ordering Agent
- **SIDEBAR CONDENSING:**
  - **Sales group condensed to 3 items:**
    - **Lead Center** - Combines Lead Carousel, QuickQuote, Door Knocking with tabbed interface
    - **Gmail** - Renamed from Communications
    - **Performance** - Combines My Performance + Profitability with tabbed interface
  - **Build Schedule** moved to standalone top-level tab
  - Created `LeadCenterPage.jsx` and `PerformancePage.jsx` as hub pages
- **NEW AI AGENT: Material Ordering Agent** (`AIMaterialOrderingAgentPage.jsx`)
  - **Full 4-step PO workflow:**
    1. Read Measurements (EagleView, Roofr, manual reports)
    2. Check Build List (unchecked items excluded from PO)
    3. Calculate + Waste (complexity-based factors: simple 0%, moderate 5%, complex 7%, extreme 12%)
    4. Generate PO (send to supplier)
  - **8 tabs:** Setup, Suppliers, Product Catalog, Package Mapping, Orders, Configuration, Activity Log, Analytics
  - **Supplier Management:** ABC Supply, SRS Distribution, Beacon Roofing with connection status
  - **Product Catalog:** 7 categories (Shingles, Underlayment, Flashing, Ventilation, Ridge & Hip, Fasteners, Accessories)
  - **Package Mapping:** Good/Better/Best package to specific manufacturer products
  - **PO Builder Modal:** Full 4-step wizard that generates line items with:
    - SKU codes, descriptions, quantities, units, prices, totals
    - Automatic waste factor application
    - Manager approval workflow for orders over threshold
    - Submit to supplier functionality
  - **Analytics:** Spend by supplier, waste accuracy, cost per square trending, supplier performance scores

### v2.31.0 (Feb 25, 2026) - User Profile Dropdown & Sidebar Cleanup
- **NEW FEATURE:** User Profile Dropdown in sidebar header
  - Created `/app/frontend/src/components/UserProfileDropdown.jsx`
  - Organized dropdown sections:
    - **MY ACCOUNT**: My Profile, Time Off Requests
    - **ADMINISTRATION** (Admin only): Team Management, Security Center, Service Keys, Lead Sources
    - **INTEGRATIONS** (Admin only): Integration Settings, Email Templates, Email Automations, Comm Automations, Automation Center
    - **MANAGEMENT** (Admin only): Project Manager Portal, Invoice History
    - Policies & Guidelines
    - Sign Out
  - Role-based visibility (admin items hidden for non-admin users)
  - Animated expand/collapse with Framer Motion
- **UI CLEANUP:** Removed ADMIN and PROFILE groups from sidebar
  - Sidebar now has only 4 groups: Competition, Sales, AI Agents, Resources
  - Cleaner, more focused navigation
  - All admin/profile functionality accessible via dropdown
- **NEW AI AGENTS (3):**
  - **AI Document Processor** (`/app/frontend/src/pages/AIDocumentProcessorPage.jsx`)
    - OCR & automated data extraction
    - Support for PDF, JPG, PNG, DOCX, XLSX
    - Auto-extract claims and estimates
    - Document categorization
  - **AI Scheduling Agent** (`/app/frontend/src/pages/AISchedulingAgentPage.jsx`)
    - Google Calendar integration
    - Working hours and days configuration
    - Auto-schedule inspections and follow-ups
    - Customer self-booking page
    - SMS/Email reminders
    - Route optimization
  - **AI Reporting Agent** (`/app/frontend/src/pages/AIReportingAgentPage.jsx`)
    - Automated weekly and monthly reports
    - Report templates (Sales Summary, Executive Brief, Team Performance, etc.)
    - Multiple export formats (PDF, Excel, HTML)
    - Slack webhook integration
    - AI-powered insights
- **AI AGENT INTEGRATION INTO JOB CARDS & LEAD CAROUSEL:**
  - Created `/app/frontend/src/components/AIQuickActions.jsx` - reusable AI actions component
  - **Lead Carousel:** Added "AI Actions" column with AI Text, AI Call, Schedule buttons
  - **Job Card Overview Tab:** Added "AI Quick Actions" section with 4 buttons:
    - AI Text (blue) - Send AI-generated follow-up
    - Schedule (emerald) - AI-powered scheduling
    - Coach Tip (amber) - Get AI coaching insight
    - Request Review (yellow) - Request Google review
  - **Job Card Documents Tab:** Added "AI Document Extraction" section
    - Auto-extract claim numbers, amounts, dates from insurance docs
    - AI Extract button integrated with Document Processor agent

### v2.30.0 (Feb 25, 2026) - AI Agent Admin Panels Overhaul
- **MAJOR UPDATE:** Transformed all AI Agent pages from marketing placeholders to functional admin panels
  - Removed all pricing/marketing copy ($149/month, "Coming Soon", etc.)
  - Added 4 standard tabs to each agent: Setup, Configuration, Activity Log, Analytics
  - Backend: `/app/backend/routes/ai_agents.py` - Generic config/activity/analytics API
  - **Updated Agent Pages (8 total):**
    1. **AI Chat Widget** - Embed code generator, widget preview, allowed domains
    2. **AI Receptionist (Vapi)** - Voice AI config, greeting scripts, call forwarding
    3. **AI Cold Caller (Vapi)** - Dialer controls, lead list management, call scripts
    4. **AI Email Nurture** - Email sequences, SendGrid integration, AI personalization
    5. **AI Estimator** - Pricing rules, pitch multipliers, waste factors, test estimator
    6. **AI Pipeline Coach** - Pipeline health scoring, stale lead alerts, coaching insights
    7. **Smart Supplement** - Xactimate integration, carrier-specific formatting, follow-up config
    8. **AI Review Request** - Already had proper admin panel
  - Each page has real configuration fields, toggles, connection status panels
  - Activity logs track all agent actions
  - Analytics dashboards with metrics and charts

### v2.29.0 (Feb 25, 2026) - AI Review Request Agent
- **NEW FEATURE:** AI Review Request Agent for automated Google review requests
  - Claude AI-powered personalized message generation
  - Multi-channel delivery (SMS & Email)
  - Configurable delay after job completion (default: 2 days)
  - Follow-up sequences for non-responders
  - Bulk send capability for multiple contacts
  - Analytics dashboard with response rate tracking
  - Mark as reviewed functionality
  - Preview AI-generated messages before sending
  - Backend: `/app/backend/routes/ai_review_agent.py`
  - Frontend: `/app/frontend/src/pages/AIReviewAgentPage.jsx`
  - **Note:** Twilio SMS and Email integrations are MOCKED pending credentials

### v2.28.0 (Feb 25, 2026) - AI SMS Follow-Up Agent
- **NEW FEATURE:** AI SMS Follow-Up Agent for automated lead conversations
  - Claude AI-powered response generation
  - Twilio SMS integration (pending credentials)
  - Conversation tracking and history
  - Auto-follow-up triggers for new leads
  - Manual message override for reps
  - Analytics dashboard
  - Backend: `/app/backend/routes/ai_sms_agent.py`
  - Frontend: `/app/frontend/src/pages/AISMSAgentPage.jsx`

### v2.27.0 (Feb 25, 2026) - PDF Fixes & UI Updates
- **PDF Generator Overhaul:**
  - Fixed page cutoff issues with proper page break handling
  - Compact 2-page layout (removed roof diagram page)
  - Proper footer with contact info on each page
  - Updated company info: Firestone Roofing and Restoration
  - Phone: (330) 608-7531
  - Email: Info@firestonerestorations.com
  - Website: firestonerestorations.com
  - Checkmarks drawn as lines (not Unicode)
  
- **Homeowner Portal PDF Preview:**
  - Added PDF preview on Agreement step (step 4)
  - Fullscreen viewer with download option
  
- **UI Updates:**
  - Job Card KPI colors: Job Value & PM = Green, Materials & Labor = Red
  - Removed Power Attic Fan from add-on options

---

## Core Features

### 1. AI Agent Marketplace (In Development)

**Tier 1 - Core Revenue Drivers:**
| Agent | Status | UI Status |
|-------|--------|-----------|
| AI SMS Follow-Up | ✅ Functional | Admin Panel |
| AI Review Request | ✅ Functional | Admin Panel |
| AI Chat Widget | ✅ Admin Panel | Vapi Setup Needed |
| AI Cold Calling (Vapi) | ✅ Admin Panel | Vapi Setup Needed |
| AI Receptionist (Vapi) | ✅ Admin Panel | Vapi Setup Needed |

**Tier 2 - High-Value Differentiators:**
| Agent | Status | UI Status |
|-------|--------|-----------|
| AI Estimator | ✅ Admin Panel | Config Complete |
| AI Document Processor | 📋 Planned | - |
| AI Email Nurture | ✅ Admin Panel | SendGrid Setup Needed |

**Tier 3 - Intelligence & Analytics:**
| Agent | Status | UI Status |
|-------|--------|-----------|
| AI Pipeline Coach | ✅ Admin Panel | Config Complete |
| AI Lead Scoring | 📋 Planned | - |
| AI Reporting Agent | 📋 Planned | - |

### 2. CRM Pipeline
- Lead management with stages (Retail & Insurance)
- Contact details, notes, documents
- Quick actions (call, SMS, email)
- Job Cards with colored KPI bubbles

### 3. Digital Proposal System
- 5-step wizard (Customer → Package → Add-ons → Financing → Review → E-Sign)
- PDF generation with company branding
- Customer portal for online signing
- Stripe payment integration

### 4. Automation Center
- 7 automated workflows:
  1. Stale Lead Revival
  2. Invoice Aging Reminders
  3. Supplement Follow-ups
  4. Financing Follow-ups
  5. Weather-Triggered Outreach
  6. Job Progress Updates
  7. Claim Status Updates

### 5. Gamification (Turf War)
- Points system
- Goals & Incentives
- Leaderboard

---

## Technical Architecture

### Backend
- FastAPI with MongoDB (Motor async driver)
- APScheduler for background jobs
- Twilio for SMS
- Claude AI via Emergent LLM Key
- Stripe for payments

### Frontend
- React 19 with Framer Motion
- Tailwind CSS + Shadcn/UI
- jsPDF for PDF generation

### Key API Routes
- `/api/ai-sms/*` - AI SMS Agent
- `/api/ai-review/*` - AI Review Request Agent
- `/api/automations/*` - Automation workflows
- `/api/contacts/*` - CRM contacts
- `/api/proposals/*` - Digital proposals

---

## Prioritized Backlog

### P0 (Critical)
- ⏳ Twilio credentials needed for AI SMS Agent

### P1 (High Priority)
1. AI Chat Widget
2. AI Receptionist (Vapi)
3. AI Cold Caller (Vapi)
4. Google OAuth fix (blocked on credentials)

### P2 (Medium Priority)
1. AI Email Nurture Agent
2. AI Pipeline Coach
3. Vapi integration (Cold Caller, Receptionist)

### P3 (Low Priority)
1. AI Document Processor
2. AI Competitive Intel Agent
3. AI Social Media Agent

---

## 3rd Party Integrations

| Service | Status | Notes |
|---------|--------|-------|
| Claude AI | ✅ Active | Emergent LLM Key |
| Twilio SMS | ⏳ Pending | Needs user credentials |
| Stripe | ✅ Active | Test mode |
| Google OAuth | ❌ Blocked | Credentials deleted |
| Nano Banana | ✅ Active | Image generation |

---

## Test Credentials
- **Admin**: Joey, PIN: 0000
- **Sales Manager**: Quentin Griffin, PIN: 1234
- **Standard User**: Jake Justice, PIN: 1234
