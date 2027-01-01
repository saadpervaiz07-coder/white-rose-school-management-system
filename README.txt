WHITE ROSE SCHOOL MANAGEMENT SYSTEM
ADMIN PORTAL - UPDATE 2

This is a frontend-only update. It does NOT replace or modify your backend, Supabase database, .env file, or node_modules.

WHAT'S NEW IN THIS UPDATE
- Improved admin dashboard with recent fee payments and examination activity.
- Relationship dropdowns instead of manually entering database UUIDs:
  * Student class assignment
  * Class academic year and class teacher
  * Attendance student
  * Fee invoice student
  * Examination academic year and class
- Record fee payments directly from the invoice list.
- Export management lists to CSV.
- Clearer relationship labels in student, class, attendance, fee and examination tables.
- Existing login, theme switcher, responsive layout and API integration retained.

INSTALLATION (Windows PowerShell)
1. Keep your backend server running in its existing terminal.
2. From the project root, create a backup of your current frontend:

   Copy-Item .\frontend .\frontend-backup-v1 -Recurse -Force

3. Download and extract this ZIP into a temporary folder:

   Expand-Archive -LiteralPath "$env:USERPROFILE\Downloads\white-rose-admin-frontend-v2.zip" -DestinationPath ".\frontend-update" -Force

4. Replace the frontend files:

   Copy-Item -Path ".\frontend-update\frontend\*" -Destination ".\frontend" -Recurse -Force

5. Remove the temporary extraction folder:

   Remove-Item ".\frontend-update" -Recurse -Force

6. If the Python frontend server is already running, leave it running. Refresh the browser with Ctrl+F5.

RUNNING THE PROJECT
Backend (project root):
   npm run dev

Frontend (second terminal, project root):
   py -m http.server 5500

Open:
   http://localhost:5500/frontend/

API:
   http://localhost:5000/api

IMPORTANT
- This update only contains the frontend folder.
- Do not put Supabase service-role keys or .env values in frontend files.
- Student and teacher account creation uses the existing protected backend endpoints.
- Fee payment submission uses the existing /api/fees/invoices/:invoiceId/payments endpoint.
- After installing, sign in with your existing administrator account.
