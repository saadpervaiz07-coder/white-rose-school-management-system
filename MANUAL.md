

# WHITE ROSE SCHOOL MANAGEMENT SYSTEM
## Local Development Manual

---

### 1. Requirements

Before starting the project, make sure these are installed:

- Node.js (LTS version)
- npm (installed automatically with Node.js)
- Python 3
- Visual Studio Code (recommended)

To verify installations, open PowerShell and run:

```powershell
node -v
npm -v
py --version
```

### 2. Project Environment Setup

Open the project root folder in PowerShell:

```text
C:\d e s k t o p\School Management System\WHITE-ROSE-SCHOOL-MANAGEMENT-SYSTEM
```

Make sure the `.env` file exists in the project root.

If `.env` does not exist:

1. Copy `.env.example`.
2. Rename the copied file to `.env`.
3. Add the correct Supabase credentials.

The `.env` file must contain these environment variables:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

Replace the example values with the actual credentials from your Supabase project.

**Important:**

- Never share the `.env` file publicly.
- Never upload the service role key to GitHub.
- Do not put the service role key in frontend files.

### 3. Install Project Dependencies

Open PowerShell in the project root directory.

Run:

```powershell
npm install
```

Wait until all dependencies have been installed.

This step is generally required only for the initial setup or when dependencies change.

### 4. Start the Backend Server

Open the **first PowerShell terminal**.

Make sure the current directory is the project root.

Run:

```powershell
npm run dev
```

The backend development server should start on:

```text
http://localhost:5000
```

Keep this terminal running while using the application.

**Note:** Use `npm run dev` for local development. Do not use `npm start` as the normal local development command.

### 5. Start the Frontend Server

Open a **second PowerShell terminal**.

Navigate to the project root directory.

Run:

```powershell
py -m http.server 5500
```

The frontend static server will start on port `5500`.

Keep this terminal running as well.

### 6. Open the Application

Open your browser and visit:

```text
http://localhost:5500/frontend/
```

The White Rose School Management System should now open locally.

### 7. Local API Configuration

The frontend currently uses this local backend API address:

```text
http://localhost:5000/api
```

Make sure the backend is running before using the application.

Both servers must remain active:

**Backend:**

```text
http://localhost:5000
```

**Frontend:**

```text
http://localhost:5500/frontend/
```

### 8. Troubleshooting

**If `npm run dev` does not work:**

- Check that Node.js is installed.
- Make sure PowerShell is in the project root.
- Run `npm install`.
- Check that the `.env` file exists and contains valid Supabase credentials.
- Check whether port `5000` is already being used.

**If the frontend does not open:**

- Check that Python is installed.
- Make sure the frontend server is running.
- Confirm that the `frontend` folder exists in the project root.
- Open the correct address:

```text
http://localhost:5500/frontend/
```

**If the application cannot connect to the backend:**

- Make sure the backend terminal is still running.
- Confirm that the API address in `frontend/js/app.js` is:

```text
http://localhost:5000/api
```

- Check the backend terminal for errors.

### 9. Stopping the Application

To stop either server, press:

```text
CTRL + C
```

Do this separately in each PowerShell terminal.

### 10. Quick Start Commands

**Backend — First Terminal:**

```powershell
npm run dev
```

**Frontend — Second Terminal:**

```powershell
py -m http.server 5500
```

**Open Application:**

```powershell
start http://localhost:5500/frontend/
```

---

**END OF LOCAL DEVELOPMENT MANUAL**

**WHITE ROSE SCHOOL MANAGEMENT SYSTEM**

