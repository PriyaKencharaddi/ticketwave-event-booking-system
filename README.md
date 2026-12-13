# TicketWave 3D Studio — Event Ticket Booking System (Incubyte TDD Kata)

Full-stack **Event Ticket Booking System** built with **Node.js, TypeScript, Express, Prisma (SQLite), Jest/Supertest** and a **React + TypeScript + Tailwind CSS** SPA featuring the **360° Interactive 3D Amphitheater Canvas**, tiered pricing (**VIP Zone A**, **Section B1**, **General Admission**), digital entry passes, and **Holographic Digital Ticket Passes**.

## Repository

https://github.com/PriyaKencharaddi/ticketwave-event-booking-system

## One-Command Automated Setup
- **Windows (PowerShell):**
  ```powershell
  .\setup_all.ps1
  ```
- **macOS / Linux (Bash):**
  ```bash
  chmod +x setup_all.sh
  ./setup_all.sh
  ```

## Running Locally
1. **Backend (`http://localhost:5000`):**
   ```bash
   cd backend
   npm run dev
   ```
   *(Automatically seeds the demo User `aarav@ticketwave.in` / `Password@1`, Admin `admin@ticketwave.in` / `Admin@123`, and showcase events into SQLite on first boot.)*

2. **Frontend (`http://localhost:5173`):**
   ```bash
   cd frontend
   npm run dev
   ```

## My AI Usage
- **AI Tools Used:** Google Gemini and ChatGPT Codex
- **How I Used AI:**
  - Designed the layered REST API architecture (Services, Controllers, Middlewares) and SQLite Prisma schema with unique `eventCode` constraints and atomic booking transactions.
  - Generated Jest + Supertest TDD test suites covering auth, RBAC, multi-criteria search, whole-number ticket validation, and seat restoration upon cancellation.
- Converted the TicketWave 3D Studio amphitheater interface (360° orbitable HTML5 3D canvas, VIP/Section B1/General tier selector, digital entry pass, and Holographic Ticket Pass modal) into React + TypeScript components connected to the live Express API.
- **Reflection:** AI accelerated scaffolding, 3D canvas projection math, and edge-case test generation while keeping full human oversight over TDD Red-Green-Refactor commits and business logic verification.

## Verification

The backend test report is available in [TEST_REPORT.md](TEST_REPORT.md). The last verified run passed all 11 API tests, including authentication, authorization, unique event-code validation, upcoming-event filtering, ticket validation, authoritative price calculation, and cancellation seat restoration. The frontend production build also completes successfully with `npm run build`.

## Render Deployment

**Live demo:** https://ticketwave-5k5z.onrender.com

The repository includes a Docker-based `render.yaml` for a single free Render web service. It hosts the React app and API from one URL. The deployment was verified on Render from commit `55e1267`.

The free tier has an ephemeral filesystem, so its SQLite data is reset whenever the service restarts, redeploys, or spins down; use it only as a demo deployment. After inactivity, the free service can take around 50 seconds to wake up for the first request.

## Screenshots

- [Desktop authentication screen](screenshots/01-authentication-screen.png)
- [Tablet authentication screen](screenshots/02-authentication-tablet.png)
- [3D Venue Map after sign-in](screenshots/03-3d-venue-map.png)
- [Booking confirmation pass](screenshots/04-booking-confirmation.png)
- [My Bookings view](screenshots/05-my-bookings.png)
- [Admin Venue & Event Portal](screenshots/06-admin-portal.png)
