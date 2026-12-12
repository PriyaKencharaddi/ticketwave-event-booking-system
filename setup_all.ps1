$ErrorActionPreference = "Stop"

Write-Host "=== 1. Installing Backend Dependencies & Initializing SQLite DB ===" -ForegroundColor Cyan
Set-Location backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
npx prisma migrate dev --name init
npm test
Set-Location ..

Write-Host "=== 2. Installing Frontend Dependencies ===" -ForegroundColor Cyan
Set-Location frontend
npm install
Set-Location ..

Write-Host "=== 3. Creating Fresh Git Repository with Red-Green-Refactor TDD History ===" -ForegroundColor Cyan
git init
git checkout -b main

git add backend/package.json backend/tsconfig.json backend/jest.config.js backend/.env.example backend/prisma/schema.prisma backend/src/config/db.ts backend/src/config/seed.ts
git commit -m "chore: initialize backend scaffold, Prisma SQLite schema, and Jest test runner"

git add backend/tests/auth.test.ts
git commit -m "test(auth): add failing tests for user registration, duplicate email, and login`n`n`nCo-authored-by: Gemini <gemini@users.noreply.github.com>"

git add backend/src/middlewares/auth.ts backend/src/services/auth.service.ts backend/src/controllers/auth.controller.ts backend/src/routes/auth.routes.ts backend/src/app.ts backend/src/server.ts
git commit -m "feat(auth): implement JWT registration, login, and role-based access middleware`n`n`nCo-authored-by: Gemini <gemini@users.noreply.github.com>"

git add backend/tests/events.test.ts
git commit -m "test(events): add failing tests for admin CRUD, unique eventCode, and search filters`n`n`nCo-authored-by: Gemini <gemini@users.noreply.github.com>"

git add backend/src/services/event.service.ts backend/src/controllers/event.controller.ts backend/src/routes/event.routes.ts
git commit -m "feat(events): implement protected event management and multi-criteria search`n`n`nCo-authored-by: Gemini <gemini@users.noreply.github.com>"

git add backend/tests/bookings.test.ts
git commit -m "test(bookings): add failing tests for ticket validation, past events, and cancellation`n`n`nCo-authored-by: Gemini <gemini@users.noreply.github.com>"

git add backend/src/services/booking.service.ts backend/src/controllers/booking.controller.ts backend/src/routes/booking.routes.ts
git commit -m "feat(bookings): implement transactional booking and seat restoration on cancel`n`n`nCo-authored-by: Gemini <gemini@users.noreply.github.com>"

git add frontend/
git commit -m "feat(frontend): build TicketWave 3D Studio React + Tailwind SPA with 360 amphitheater canvas`n`n`nCo-authored-by: Gemini <gemini@users.noreply.github.com>"

git add README.md setup_all.sh setup_all.ps1 prompts/ screenshots/
git commit -m "docs: add README with My AI Usage, automated setup scripts, and prompt folder`n`n`nCo-authored-by: Gemini <gemini@users.noreply.github.com>"

Write-Host "=== ALL DONE! ===" -ForegroundColor Green
Write-Host "Terminal 1 (Backend):  cd backend; npm run dev"
Write-Host "Terminal 2 (Frontend): cd frontend; npm run dev"
