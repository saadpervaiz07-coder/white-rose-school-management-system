(() => {
  "use strict";
  // const API_BASE = "http://localhost:5000/api";
  const API_BASE = ["localhost", "127.0.0.1"].includes(location.hostname)
    ? "http://localhost:5000/api"
    : "/api";
  const TOKEN_KEY = "whiteRoseAccessToken";
  const USER_KEY = "whiteRoseUser";
  const THEME_KEY = "whiteRoseTheme";
  const $ = (selector, root = document) => root.querySelector(selector);
  const app = $("#app");
  const state = { token: localStorage.getItem(TOKEN_KEY), user: safeJson(localStorage.getItem(USER_KEY)), page: "dashboard", dashboard: null, cache: {}, lookups: {}, modal: null };

  const icons = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="13" width="7" height="8" rx="1"/>',
    students: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    teachers: '<path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M20 8v6m-3-3h6"/>',
    classes: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4"/>',
    subjects: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
    attendance: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 15l2 2 5-5"/>',
    fees: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
    exams: '<path d="M8 3h8l4 4v14H4V3h4Z"/><path d="M16 3v5h5M8 13h8M8 17h6"/>',
    years: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h3M8 17h7"/>',
    reports: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-4 4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L7 15a8 8 0 0 1 0-2l-1.4-1.1L7 9.5l1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1 .2 2Z"/>',
    plus: '<path d="M12 5v14M5 12h14"', search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"', bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"',
    moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>', trash: '<path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6m4 4v7m6-7v7"',
    logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"', close: '<path d="m18 6-12 12M6 6l12 12"'
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.dashboard}</svg>`;
  function brandLogo(variant = "light", extraClass = "") {
    const file = variant === "dark" ? "white-rose-logo-dark.png" : "white-rose-logo-light.png";
    return `<img class="brand-logo ${extraClass}" src="./assets/images/${file}" alt="White Rose Grammar School crest" />`;
  }
  function safeJson(value) { try { return JSON.parse(value); } catch { return null; } }
  function esc(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function initials(name) { return String(name || "Admin").trim().split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase(); }
  function money(value) { return new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 }).format(Number(value || 0)); }
  function date(value) { if (!value) return "—"; const d = new Date(value); return Number.isNaN(d.getTime()) ? esc(value) : d.toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" }); }
  // function toast(message, type = "success") { const node = document.createElement("div"); node.className = `toast ${type === "error" ? "error" : ""}`; node.textContent = message; $("#toast-region").append(node); setTimeout(() => node.remove(), 3600); }
  function toast(message, type = "success") {
    const node = document.createElement("div");
    node.className = `toast ${type === "error" ? "error" : ""}`;
    node.textContent = message;
    $("#toast-region").append(node);

    // agle frame par class lagao, taake enter transition chale
    requestAnimationFrame(() => node.classList.add("show"));

    setTimeout(() => {
      node.classList.remove("show"); // exit transition
      node.addEventListener("transitionend", () => node.remove(), { once: true });
      setTimeout(() => node.remove(), 500); // fallback
    }, 3600);
  }
  const getCache = new Map();
  function api(path, options = {}) {
    if (options.method && options.method !== "GET") { getCache.clear(); return request(path, options).finally(() => getCache.clear()); }
    const key = `${state.token}|${path}`, hit = getCache.get(key);
    if (hit && Date.now() - hit.at < 30000) return hit.promise.then(body => structuredClone(body));
    const promise = request(path, options);
    getCache.set(key, { at: Date.now(), promise });
    promise.catch(() => getCache.delete(key));
    return promise.then(body => structuredClone(body));
  }
  async function request(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    let response;
    try { response = await fetch(`${API_BASE}${path}`, { ...options, headers }); }
    catch { throw new Error("Cannot reach the backend. Make sure the White Rose server is running on http://localhost:5000."); }
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.success === false) {
      if (response.status === 401) logout(false);
      throw new Error(body.message || `Request failed (${response.status}).`);
    }
    return body;
  }
  function themeInit() { const theme = localStorage.getItem(THEME_KEY) || "light"; document.documentElement.dataset.theme = theme; }
  function setTheme() { const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = next; localStorage.setItem(THEME_KEY, next); const b = $("#theme-toggle"); if (b) b.innerHTML = icon(next === "dark" ? "sun" : "moon"); }
  function navLink(key, label, glyph) { return `<button class="nav-link ${state.page === key ? "active" : ""}" data-page="${key}"><span class="nav-icon">${icon(glyph)}</span><span>${label}</span></button>`; }
  function shell() {
    const name = state.user?.full_name || "Administrator";
    const theme = document.documentElement.dataset.theme;
    app.innerHTML = `<div class="layout">
      <aside class="sidebar" id="sidebar">
        <div class="brand">${brandLogo("light")}<div><div class="brand-name">White Rose</div><div class="brand-sub">School Management</div></div></div>
        <div class="nav-label">Workspace</div><nav class="nav-list">
          ${navLink("dashboard", "Dashboard", "dashboard")}
          ${navLink("students", "Students", "students")}
          ${navLink("teachers", "Teachers", "teachers")}
          ${navLink("classes", "Classes", "classes")}
          ${navLink("subjects", "Subjects", "subjects")}
        </nav>
        <div class="nav-label">Academic</div><nav class="nav-list">
          ${navLink("class-subjects", "Class Subjects", "subjects")}
          ${navLink("examination-subjects", "Examination Subjects", "exams")}
          ${navLink("attendance", "Attendance", "attendance")}
          ${navLink("fees", "Fees & Payments", "fees")}
          ${navLink("examinations", "Examinations", "exams")}
          ${navLink("academic-years", "Academic Years", "years")}
        </nav>
        <div class="nav-label">Insights</div><nav class="nav-list">
          ${navLink("reports", "Reports", "reports")}
          ${navLink("settings", "Settings", "settings")}
        </nav>
        <div class="sidebar-bottom"><div class="sidebar-note"><strong>“Learning with purpose.”</strong><span>A thoughtful space to manage every part of your school community.</span></div><div class="sidebar-user"><div class="avatar">${esc(initials(name))}</div><div><strong>${esc(name)}</strong><small>Administrator</small></div></div></div>
      </aside>
      <main class="main-area"><header class="topbar"><div class="topbar-left"><button class="icon-btn mobile-menu" id="mobile-menu" aria-label="Open menu">${icon("menu")}</button><div><div class="eyebrow">White Rose / Administration</div><div class="topbar-title" id="topbar-title">Dashboard</div></div></div><div class="topbar-actions"><button class="icon-btn" id="theme-toggle" aria-label="Toggle theme">${icon(theme === "dark" ? "sun" : "moon")}</button><button class="icon-btn" id="refresh-page" aria-label="Refresh">${icon("refresh")}</button><div class="top-user"><div class="avatar">${esc(initials(name))}</div><div class="user-copy"><strong>${esc(name)}</strong><small>Administrator</small></div></div><button class="icon-btn" id="logout-btn" aria-label="Sign out">${icon("logout")}</button></div></header><section class="content" id="page-content"><div class="loading-state">Loading your workspace…</div></section></main>
    </div>`;
    app.querySelectorAll("[data-page]").forEach(btn => btn.addEventListener("click", () => navigate(btn.dataset.page)));
    $("#theme-toggle").addEventListener("click", setTheme);
    $("#refresh-page").addEventListener("click", () => loadPage(true));
    $("#logout-btn").addEventListener("click", () => logout(true));
    $("#mobile-menu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  }
  function loginView() {
    app.innerHTML = `<div class="login-screen"><section class="login-art"><div class="brand">${brandLogo("light")}<div><div class="brand-name">White Rose</div><div class="brand-sub">School Management System</div></div></div><div class="login-message"><div class="eyebrow">A better way to nurture learning</div><h1>Every learner.<br>Every possibility.</h1><p>A calm, connected workspace for the people who make education meaningful. Manage your school with clarity and care.</p></div><div class="login-art-foot">WHITE ROSE SCHOOL MANAGEMENT · ADMINISTRATION</div></section><section class="login-panel"><div class="login-card">${brandLogo(document.documentElement.dataset.theme === "dark" ? "light" : "dark", "login-brand-logo")}<div class="eyebrow">School management portal</div><h2>Welcome back</h2><p>Sign in with your school account. Your administrator, teacher or student workspace will open automatically.</p><form class="login-form" id="login-form"><div class="field"><label for="login-email">Email address</label><input id="login-email" name="email" type="email" placeholder="admin@whiterose.edu" autocomplete="username" required></div><div class="field"><label for="login-password">Password</label><input id="login-password" name="password" type="password" placeholder="Enter your password" autocomplete="current-password" required></div><div id="login-error" class="error-state" hidden></div><button class="btn btn-primary" type="submit">Sign in to dashboard ${icon("logout")}</button></form><div class="login-foot">Secure access · White Rose School Management System</div></div></section></div>`;
    $("#login-form").addEventListener("submit", login);
  }
  async function login(event) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const button = event.currentTarget.querySelector("button[type=submit]"); button.disabled = true; button.textContent = "Signing in…";
    try {
      const result = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: form.get("email"), password: form.get("password") }) });
      if (!["admin", "teacher", "student"].includes(result.user?.role)) throw new Error("This account does not have a supported portal role.");
      state.token = result.session.access_token; state.user = result.user; state.cache = {}; state.lookups = {}; localStorage.setItem(TOKEN_KEY, state.token); localStorage.setItem(USER_KEY, JSON.stringify(state.user)); state.page = "dashboard"; render(); toast("Welcome back, " + (state.user.full_name || "there") + ".");
    } catch (error) { const box = $("#login-error"); box.hidden = false; box.textContent = error.message; }
    finally { if (button.isConnected) { button.disabled = false; button.innerHTML = `Sign in to dashboard ${icon("logout")}`; } }
  }
  async function logout(callApi = true) {
    const token = state.token; if (callApi && token) { try { await fetch(`${API_BASE}/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }); } catch { } }
    state.token = null; state.user = null; state.cache = {}; state.lookups = {}; state.portalData = null; localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); loginView();
  }
  function render() { themeInit(); if (!state.token || !state.user) { loginView(); return; } if (state.user.role === "admin") { shell(); loadPage(); } else { rolePortalShell(state.user.role); loadRolePortalPage(); } }
  const pageMeta = {
    dashboard: ["Dashboard", "A clear view of what is happening across your school."],
    students: ["Students", "Manage student records, admissions and enrolment."],
    teachers: ["Teachers", "Manage your teaching team and staff accounts."],
    classes: ["Classes", "Organise grade levels, sections and class teachers."],
    subjects: ["Subjects", "Maintain the subjects offered by your school."],
    attendance: ["Attendance", "Review daily attendance records and patterns."],
    fees: ["Fees & Payments", "Track invoices, collections and outstanding balances."],
    examinations: ["Examinations", "Plan examinations and monitor publication status."], "academic-years": ["Academic Years", "Manage school sessions and the active academic year."],
    reports: ["Reports & Insights", "A consolidated view of school activity and performance."],
    settings: ["Settings", "Manage your workspace preferences and session."],
    "class-subjects": ["Class Subjects", "Assign subjects and teachers to school classes."],
    "examination-subjects": ["Examination Subjects", "Configure examination subjects and their marks."]
  };
  function navigate(page) { if (!pageMeta[page]) return; state.page = page; $("#sidebar")?.classList.remove("open"); shell(); loadPage(); }
  async function loadPage(force = false) {
    const host = $("#page-content"); if (!host) return; const page = state.page; const [title, subtitle] = pageMeta[page]; $("#topbar-title").textContent = title; host.innerHTML = '<div class="loading-state">Loading ' + esc(title.toLowerCase()) + '…</div>';
    try {
      if (page === "dashboard" || page === "reports") { const data = await api("/admin/dashboard"); state.dashboard = data; if (page === "dashboard") await ensureLookups("fees"); await ensureLookups("students"); host.innerHTML = page === "dashboard" ? dashboardMarkup(data) : reportsMarkup(data); bindCommon(); }
      else if (page === "class-subjects") {
        await ensureLookups("class-subjects");

        const result = await api("/class-subjects");
        const rows = result.class_subjects || [];

        state.cache["class-subjects"] = rows;

        host.innerHTML = classSubjectsMarkup(rows);
        bindClassSubjects();
      }
      else if (page === "examination-subjects") {
        await ensureLookups("examination-subjects");
        const [examResult, assignmentResult] = await Promise.all([
          api("/examinations"),
          api("/class-subjects")
        ]);
        state.cache.examinations = examResult.examinations || [];
        state.cache["class-subjects"] = assignmentResult.class_subjects || [];
        const exams = state.cache.examinations;
        if (!exams.length) {
          host.innerHTML = examinationSubjectsEmptyPage();
          $("#go-to-examinations")?.addEventListener("click", () => navigate("examinations"));
        } else {
          const selected = exams.find(x => x.id === state.currentExaminationId) || exams.find(x => !["completed", "published"].includes(String(x.status).toLowerCase())) || exams[0];
          await loadExaminationSubjectList(selected.id);
        }
      }
      else if (page === "settings") { host.innerHTML = settingsMarkup(); bindSettings(); bindCommon(); }
      else { const config = entityConfig[page]; const data = await api(config.endpoint); const rows = data[config.key] || []; state.cache[page] = rows; await ensureLookups(page); host.innerHTML = entityMarkup(page, rows, subtitle); bindEntity(page); }
    } catch (error) { host.innerHTML = `<div class="page-heading"><div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div></div><div class="card error-state">${esc(error.message)}<br><br><button class="btn btn-secondary" id="retry-load">Try again</button></div>`; $("#retry-load")?.addEventListener("click", loadPage); }
  }


  function classSubjectsMarkup(rows) {
    const classes = state.lookups.classes || [];
    const subjects = state.lookups.subjects || [];
    const teachers = state.lookups.teachers || [];

    const className = id => {
      const item = classes.find(x => x.id === id);
      return item ? `${item.grade_level} · ${item.section}` : "Unknown class";
    };

    const subjectName = id => {
      const item = subjects.find(x => x.id === id);
      return item ? item.name : "Unknown subject";
    };

    const teacherName = id => {
      if (!id) return "Not assigned";
      const item = teachers.find(x => x.id === id);
      return item ? item.full_name : "Unknown teacher";
    };

    const body = rows.length
      ? rows.map((row, index) => `
          <tr>
            <td><strong>${esc(className(row.class_id))}</strong></td>
            <td>${esc(subjectName(row.subject_id))}</td>
            <td>${esc(teacherName(row.teacher_id))}</td>
            <td>
              <div class="row-actions">
                <button class="action-btn"
                  data-assignment-edit="${index}"
                  title="Change teacher">
                  ${icon("edit")}
                </button>
                <button class="action-btn"
                  data-assignment-delete="${index}"
                  title="Remove assignment">
                  ${icon("trash")}
                </button>
              </div>
            </td>
          </tr>
        `).join("")
      : "";

    return `
      <div class="page-heading">
        <div>
          <h1>Class Subjects</h1>
          <p>Manage subject and teacher assignments for each class.</p>
        </div>

        <div class="heading-actions">
          <button class="btn btn-primary" id="add-class-subject">
            ${icon("plus")} Assign Subject
          </button>
        </div>
      </div>

      <div class="card table-card">
        <div class="card-head">
          <div>
            <h3>Subject Assignments</h3>
            <p>${rows.length} assignment(s) retrieved from the database.</p>
          </div>

          <div class="table-tools">
            <div class="search-box">
              <input
                id="class-subject-search"
                type="search"
                placeholder="Search assignments..."
              >
            </div>

            <button class="btn btn-secondary btn-sm"
              id="class-subject-refresh">
              ↻ Refresh
            </button>
          </div>
        </div>

        ${rows.length ? `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Assigned Teacher</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody id="class-subject-table-body">
                ${body}
              </tbody>
            </table>
          </div>
        ` : emptyMarkup(
      "No subject assignments found",
      "Use Assign Subject to create the first class-subject assignment."
    )}
      </div>
    `;
  }

  function bindClassSubjects() {
    document
      .querySelector("#add-class-subject")
      ?.addEventListener("click", () => openClassSubjectForm());

    document
      .querySelector("#class-subject-refresh")
      ?.addEventListener("click", () => loadPage(true));

    document
      .querySelector("#class-subject-search")
      ?.addEventListener("input", event => {
        const query = event.target.value.toLowerCase();

        document
          .querySelectorAll("#class-subject-table-body tr")
          .forEach(row => {
            row.hidden = !row.textContent.toLowerCase().includes(query);
          });
      });

    document
      .querySelectorAll("[data-assignment-edit]")
      .forEach(button => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.assignmentEdit);
          openClassSubjectForm(index);
        });
      });

    document
      .querySelectorAll("[data-assignment-delete]")
      .forEach(button => {
        button.addEventListener("click", () => {
          const index = Number(button.dataset.assignmentDelete);
          deleteClassSubject(index);
        });
      });
  }

  function openClassSubjectForm(index = null) {
    const editing = index !== null;
    const row = editing
      ? state.cache["class-subjects"][index]
      : {};

    const classes = state.lookups.classes || [];
    const subjects = state.lookups.subjects || [];
    const teachers = (state.lookups.teachers || [])
      .filter(teacher => teacher.status === "active");

    const classOptions = classes.map(item => `
      <option value="${esc(item.id)}"
        ${row.class_id === item.id ? "selected" : ""}>
        ${esc(item.grade_level)} · ${esc(item.section)}
      </option>
    `).join("");

    const subjectOptions = subjects
      .filter(item => item.is_active)
      .map(item => `
        <option value="${esc(item.id)}"
          ${row.subject_id === item.id ? "selected" : ""}>
          ${esc(item.name)}${item.code ? ` (${esc(item.code)})` : ""}
        </option>
      `).join("");

    const teacherOptions = teachers.map(item => `
      <option value="${esc(item.id)}"
        ${row.teacher_id === item.id ? "selected" : ""}>
        ${esc(item.full_name)}
      </option>
    `).join("");

    const modal = document.createElement("div");
    modal.className = "modal-backdrop";

    modal.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div>
            <h3>${editing ? "Update Subject Teacher" : "Assign Subject to Class"}</h3>
            <p>
              ${editing
        ? "Change the teacher responsible for this subject."
        : "Select a class, an active subject and an optional teacher."}
            </p>
          </div>

          <button class="icon-btn" type="button" data-close>
            ${icon("close")}
          </button>
        </div>

        <form id="class-subject-form">
          <div class="modal-body">
            <div class="form-grid">

              ${editing ? "" : `
                <div class="field">
                  <label>Class *</label>
                  <select name="class_id" required>
                    <option value="">Select class</option>
                    ${classOptions}
                  </select>
                </div>

                <div class="field">
                  <label>Subject *</label>
                  <select name="subject_id" required>
                    <option value="">Select subject</option>
                    ${subjectOptions}
                  </select>
                </div>
              `}

              <div class="field full">
                <label>Assigned Teacher</label>
                <select name="teacher_id">
                  <option value="">Not assigned</option>
                  ${teacherOptions}
                </select>
              </div>

            </div>
          </div>

          <div class="modal-foot">
            <button type="button" class="btn btn-secondary" data-close>
              Cancel
            </button>

            <button type="submit" class="btn btn-primary">
              ${editing ? "Save changes" : "Create assignment"}
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.append(modal);
    state.modal = modal;

    modal.querySelectorAll("[data-close]").forEach(button => {
      button.addEventListener("click", () => modal.remove());
    });

    modal.addEventListener("click", event => {
      if (event.target === modal) modal.remove();
    });

    modal.querySelector("#class-subject-form")
      .addEventListener("submit", async event => {
        event.preventDefault();

        const button = event.currentTarget
          .querySelector('button[type="submit"]');

        button.disabled = true;
        button.textContent = "Saving...";

        const formData = new FormData(event.currentTarget);

        const teacherId = formData.get("teacher_id") || null;

        const payload = editing
          ? { teacher_id: teacherId }
          : {
            class_id: formData.get("class_id"),
            subject_id: formData.get("subject_id"),
            teacher_id: teacherId
          };

        try {
          if (editing) {
            await api(
              `/class-subjects/${encodeURIComponent(row.id)}`,
              {
                method: "PUT",
                body: JSON.stringify(payload)
              }
            );
          } else {
            await api("/class-subjects", {
              method: "POST",
              body: JSON.stringify(payload)
            });
          }

          modal.remove();

          toast(
            editing
              ? "Subject teacher updated successfully."
              : "Subject assigned to class successfully."
          );

          await loadPage(true);

        } catch (error) {
          toast(error.message, "error");
          button.disabled = false;
          button.textContent = editing
            ? "Save changes"
            : "Create assignment";
        }
      });
  }

  async function deleteClassSubject(index) {
    const row = state.cache["class-subjects"][index];

    if (!row?.id) return;

    const confirmed = confirm(
      "Are you sure you want to remove this subject assignment? " +
      "Assignments already used in examinations cannot be removed."
    );

    if (!confirmed) return;

    try {
      await api(
        `/class-subjects/${encodeURIComponent(row.id)}`,
        { method: "DELETE" }
      );

      toast("Subject assignment removed successfully.");
      await loadPage(true);

    } catch (error) {
      toast(error.message, "error");
    }
  }


  function examinationSubjectsEmptyPage() {
    return `<div class="page-heading"><div><h1>Examination Subjects</h1><p>Configure subjects and marks for each examination.</p></div></div>${emptyMarkup("No examinations found", "Create an examination first, then return here to configure its subjects and marks.")}<div style="text-align:center;margin-top:14px"><button class="btn btn-primary" id="go-to-examinations">Open Examinations</button></div>`;
  }

  async function loadExaminationSubjectList(examinationId) {
    const host = $("#page-content");
    if (!host || !examinationId) return;
    state.currentExaminationId = examinationId;
    host.innerHTML = '<div class="loading-state">Loading examination subjects…</div>';
    try {
      const exams = state.cache.examinations || [];
      const exam = exams.find(x => x.id === examinationId);
      if (!exam) throw new Error("The selected examination could not be found.");
      const result = await api(`/examination-subjects?examination_id=${encodeURIComponent(examinationId)}`);
      const rows = result.examination_subjects || [];
      state.cache["examination-subjects"] = rows;
      host.innerHTML = examinationSubjectsMarkup(exam, rows);
      bindExaminationSubjects(exam, rows);
    } catch (error) {
      host.innerHTML = `<div class="page-heading"><div><h1>Examination Subjects</h1><p>Configure subjects and marks for each examination.</p></div></div><div class="card error-state">${esc(error.message)}<br><br><button class="btn btn-secondary" id="retry-examination-subjects">Try again</button></div>`;
      $("#retry-examination-subjects")?.addEventListener("click", () => loadExaminationSubjectList(examinationId));
    }
  }

  function examinationSubjectsMarkup(exam, rows) {
    const exams = state.cache.examinations || [];
    const assignments = state.cache["class-subjects"] || [];
    const className = classLabel(exam.class_id);
    const locked = ["completed", "published"].includes(String(exam.status || "").toLowerCase());
    const subjectFor = row => row.class_subjects?.subjects?.name || row.class_subjects?.subject?.name || (state.lookups.subjects || []).find(x => x.id === (assignments.find(a => a.id === row.class_subject_id)?.subject_id))?.name || "Unknown subject";
    const examOptions = exams.map(x => `<option value="${esc(x.id)}" ${x.id === exam.id ? "selected" : ""}>${esc(x.name)} · ${esc(classLabel(x.class_id))} · ${esc(x.status || "draft")}</option>`).join("");
    const body = rows.length ? rows.map((row, index) => `<tr><td><strong>${esc(subjectFor(row))}</strong></td><td>${esc(row.maximum_marks)}</td><td>${esc(row.passing_marks)}</td><td><span class="status ${locked ? "published" : "active"}">${locked ? "Locked" : "Configured"}</span></td><td><div class="row-actions">${locked ? "" : `<button class="action-btn" data-exam-subject-edit="${index}" title="Edit marks">${icon("edit")}</button><button class="action-btn" data-exam-subject-delete="${index}" title="Remove subject">${icon("trash")}</button>`}</div></td></tr>`).join("") : "";
    return `<div class="page-heading"><div><h1>Examination Subjects</h1><p>Add class subjects to an examination and set maximum and passing marks.</p></div>${locked ? `<span class="status published">${esc(exam.status)} · Locked</span>` : `<button class="btn btn-primary" id="add-examination-subject">${icon("plus")} Add Subject</button>`}</div>
      <div class="card" style="margin-bottom:17px"><div class="card-body"><div class="form-grid"><div class="field"><label for="examination-subject-exam">Examination</label><select id="examination-subject-exam">${examOptions}</select></div><div class="field"><label>Class</label><input value="${esc(className)}" readonly></div><div class="field"><label>Status</label><input value="${esc(exam.status || "draft")}" readonly></div></div></div></div>
      <div class="card table-card"><div class="card-head"><div><h3>Configured Subjects</h3><p>${rows.length} subject(s) configured for ${esc(exam.name)}.</p></div><button class="btn btn-secondary btn-sm" id="refresh-examination-subjects">${icon("refresh")} Refresh</button></div>${rows.length ? `<div class="table-wrap"><table><thead><tr><th>Subject</th><th>Maximum Marks</th><th>Passing Marks</th><th>Configuration</th><th>Actions</th></tr></thead><tbody>${body}</tbody></table></div>` : emptyMarkup("No subjects configured", "Add subjects from this class to define the marks structure for the examination.")}</div>
      ${locked ? `<div class="notice role-notice" style="margin-top:14px">This examination is ${esc(exam.status)}. Its subject and marks configuration is read-only.</div>` : ""}`;
  }

  function bindExaminationSubjects(exam, rows) {
    $("#examination-subject-exam")?.addEventListener("change", event => loadExaminationSubjectList(event.target.value));
    $("#refresh-examination-subjects")?.addEventListener("click", () => loadExaminationSubjectList(exam.id));
    $("#add-examination-subject")?.addEventListener("click", () => openExaminationSubjectForm(exam));
    document.querySelectorAll("[data-exam-subject-edit]").forEach(button => button.addEventListener("click", () => openExaminationSubjectForm(exam, rows[Number(button.dataset.examSubjectEdit)])));
    document.querySelectorAll("[data-exam-subject-delete]").forEach(button => button.addEventListener("click", () => deleteExaminationSubject(exam, rows[Number(button.dataset.examSubjectDelete)])));
  }

  function openExaminationSubjectForm(exam, row = null) {
    const editing = Boolean(row);
    const assignments = (state.cache["class-subjects"] || []).filter(x => x.class_id === exam.class_id);
    const configured = new Set((state.cache["examination-subjects"] || []).map(x => x.class_subject_id));
    const options = assignments.filter(x => editing || !configured.has(x.id)).map(item => {
      const subject = (state.lookups.subjects || []).find(x => x.id === item.subject_id);
      const teacher = (state.lookups.teachers || []).find(x => x.id === item.teacher_id);
      return `<option value="${esc(item.id)}" ${editing && row.class_subject_id === item.id ? "selected" : ""}>${esc(subject?.name || "Unknown subject")}${teacher ? ` · ${esc(teacher.full_name)}` : ""}</option>`;
    }).join("");
    if (!editing && !options) { toast("No available class subjects. Assign subjects to this class first.", "error"); return; }
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><h3>${editing ? "Update Examination Subject" : "Add Examination Subject"}</h3><p>${esc(exam.name)} · ${esc(classLabel(exam.class_id))}</p></div><button class="icon-btn" type="button" data-close>${icon("close")}</button></div><form id="examination-subject-form"><div class="modal-body"><div class="form-grid">${editing ? `<div class="field full"><label>Subject</label><input value="${esc(row.class_subjects?.subjects?.name || (state.lookups.subjects || []).find(x => x.id === (assignments.find(a => a.id === row.class_subject_id)?.subject_id))?.name || "Selected subject")}" readonly></div>` : `<div class="field full"><label>Class Subject *</label><select name="class_subject_id" required><option value="">Select subject</option>${options}</select></div>`}<div class="field"><label>Maximum Marks *</label><input name="maximum_marks" type="number" min="0.01" step="0.01" value="${esc(row?.maximum_marks ?? 100)}" required></div><div class="field"><label>Passing Marks *</label><input name="passing_marks" type="number" min="0" step="0.01" value="${esc(row?.passing_marks ?? 40)}" required></div></div></div><div class="modal-foot"><button type="button" class="btn btn-secondary" data-close>Cancel</button><button type="submit" class="btn btn-primary">${editing ? "Save changes" : "Add subject"}</button></div></form></div>`;
    document.body.append(modal); state.modal = modal;
    modal.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => modal.remove()));
    modal.addEventListener("click", event => { if (event.target === modal) modal.remove(); });
    modal.querySelector("#examination-subject-form").addEventListener("submit", async event => {
      event.preventDefault(); const form = new FormData(event.currentTarget); const maximum = Number(form.get("maximum_marks")); const passing = Number(form.get("passing_marks"));
      if (!Number.isFinite(maximum) || maximum <= 0 || !Number.isFinite(passing) || passing < 0 || passing > maximum) { toast("Passing marks must be between zero and maximum marks.", "error"); return; }
      const button = event.currentTarget.querySelector('button[type="submit"]'); button.disabled = true; button.textContent = "Saving…";
      try {
        if (editing) await api(`/examination-subjects/${encodeURIComponent(row.id)}`, { method: "PUT", body: JSON.stringify({ maximum_marks: maximum, passing_marks: passing }) });
        else await api("/examination-subjects", { method: "POST", body: JSON.stringify({ examination_id: exam.id, class_subject_id: form.get("class_subject_id"), maximum_marks: maximum, passing_marks: passing }) });
        modal.remove(); toast(editing ? "Examination subject updated." : "Subject added to examination."); await loadExaminationSubjectList(exam.id);
      } catch (error) { toast(error.message, "error"); button.disabled = false; button.textContent = editing ? "Save changes" : "Add subject"; }
    });
  }

  async function deleteExaminationSubject(exam, row) {
    if (!row?.id || !confirm("Remove this subject from the examination? Subjects with recorded results cannot be removed.")) return;
    try { await api(`/examination-subjects/${encodeURIComponent(row.id)}`, { method: "DELETE" }); toast("Examination subject removed."); await loadExaminationSubjectList(exam.id); }
    catch (error) { toast(error.message, "error"); }
  }

  function dashboardMarkup(data) {
    const s = data.summary || {}, a = data.attendance || {}, f = data.fees?.summary || {}, e = data.examinations?.summary || {}, recent = data.recent_admissions || [];
    const today = a.today || {}; const totalToday = Object.values(today).reduce((n, v) => n + (Number(v) || 0), 0);
    return `<div class="page-heading"><div><h1>Good day, ${esc((state.user?.full_name || "Administrator").split(" ")[0])}.</h1><p>Here is your school's overview for today. Keep everything moving beautifully.</p></div><div class="heading-actions"><button class="btn btn-secondary" id="dashboard-refresh">${icon("dashboard")} Refresh overview</button></div></div>
      <div class="welcome-banner"><div class="welcome-copy"><div class="eyebrow">School at a glance</div><h2>Welcome to your command centre.</h2><p>One place to keep your school community connected, organised and thriving.</p></div><div class="welcome-meta"><span>Active academic year</span><strong>${esc(data.academic_year?.name || "Not set")}</strong></div></div>
      <div class="stats-grid">
        ${statCard("Total students", s.total_students ?? "—", "students", "gold", `${s.active_students ?? 0} active students`)}
        ${statCard("Teaching staff", s.total_teachers ?? "—", "teachers", "", `${s.active_teachers ?? 0} active teachers`)}
        ${statCard("Classes & sections", s.total_classes ?? "—", "classes", "green", `${s.total_class_capacity ?? 0} total seats capacity`)}
        ${statCard("Fee collection", money(f.total_collected), "fees", "gold", `${money(f.outstanding_balance)} outstanding`)}
      </div>
      <div class="dashboard-grid"><div class="card"><div class="card-head"><div><h3>Attendance snapshot</h3><p>Today's attendance distribution</p></div><span class="status">${totalToday} records</span></div><div class="card-body"><div class="chart-wrap">${attendanceBars(a.by_status || {})}</div><div class="legend"><span><i></i>Present</span><span><i class="wine"></i>Absent</span></div></div></div>
      <div class="card"><div class="card-head"><div><h3>Quick actions</h3><p>Jump into everyday tasks</p></div></div><div class="card-body"><div class="quick-grid"><button class="quick-action" data-quick="students"><span class="stat-icon">${icon("students")}</span><strong>Student records</strong><span>View & manage</span></button><button class="quick-action" data-quick="teachers"><span class="stat-icon gold">${icon("teachers")}</span><strong>Teaching team</strong><span>Staff directory</span></button><button class="quick-action" data-quick="attendance"><span class="stat-icon green">${icon("attendance")}</span><strong>Attendance</strong><span>Daily records</span></button><button class="quick-action" data-quick="fees"><span class="stat-icon">${icon("fees")}</span><strong>Fee invoices</strong><span>Payments & dues</span></button></div></div></div></div>
      <div class="card table-card" style="margin-top:17px"><div class="card-head"><div><h3>Recent admissions</h3><p>The latest students added to your school</p></div><button class="btn btn-secondary btn-sm" data-quick="students">View all students</button></div>${recent.length ? `<div class="table-wrap"><table><thead><tr><th>Student</th><th>Admission no.</th><th>Admission date</th><th>Class</th></tr></thead><tbody>${recent.map(r => `<tr><td><div class="person-cell"><div class="avatar">${esc(initials(r.full_name))}</div><div><strong>${esc(r.full_name)}</strong><small>Student</small></div></div></td><td>${esc(r.admission_number)}</td><td>${date(r.admission_date)}</td><td>${esc(classLabel(r.class_id))}</td></tr>`).join("")}</tbody></table></div>` : emptyMarkup("No admissions yet", "New student admissions will appear here.")}</div>
      <div class="dashboard-grid dashboard-lower" style="margin-top:17px"><div class="card table-card"><div class="card-head"><div><h3>Recent fee payments</h3><p>Latest collections recorded in the system</p></div><button class="btn btn-secondary btn-sm" data-quick="fees">Open fee register</button></div>${(data.recent_payments || []).length ? `<div class="table-wrap"><table><thead><tr><th>Student reference</th><th>Payment date</th><th>Method</th><th>Amount</th></tr></thead><tbody>${data.recent_payments.slice(0, 5).map(x => `<tr><td>${esc(studentLabel(x.student_id))}</td><td>${date(x.payment_date)}</td><td>${esc(String(x.payment_method || "—").replaceAll("_", " "))}</td><td><strong>${money(x.amount_paid)}</strong></td></tr>`).join("")}</tbody></table></div>` : emptyMarkup("No payments recorded", "Fee payments will appear here after collection.")}</div>
      <div class="card"><div class="card-head"><div><h3>Examination activity</h3><p>Latest examination records</p></div><button class="btn btn-secondary btn-sm" data-quick="examinations">View examinations</button></div><div class="card-body">${(e.recent || []).length ? `<div class="activity-list">${e.recent.slice(0, 4).map(x => `<div class="activity-item"><span class="activity-dot"></span><div><strong>${esc(x.name || "Examination")}</strong><small>${esc(x.examination_type || "Assessment")} · ${esc(x.status || "draft")}</small></div><span class="activity-date">${date(x.start_date)}</span></div>`).join("")}</div>` : emptyMarkup("No examinations yet", "Create an examination to see it here.")}</div></div></div>`;
  }
  async function ensureLookups(page) {
    const requirements = {
      students: ["classes"],
      classes: ["academic-years", "teachers"],
      attendance: ["students"],
      fees: ["students"],
      examinations: ["classes", "academic-years"],
      "class-subjects": ["classes", "teachers", "subjects"],
      "examination-subjects": ["classes", "subjects", "teachers"]
    }[page] || [];

    const tasks = requirements
      .filter(key => !state.lookups[key])
      .map(async key => {
        const endpoints = {
          classes: "/classes",
          "academic-years": "/academic-years",
          teachers: "/teachers",
          students: "/students",
          subjects: "/subjects"
        };

        const keys = {
          classes: "classes",
          "academic-years": "academic_years",
          teachers: "teachers",
          students: "students",
          subjects: "subjects"
        };

        try {
          const result = await api(endpoints[key]);
          state.lookups[key] = result[keys[key]] || [];
        } catch (error) {
          state.lookups[key] = [];
          console.warn(`Could not load ${key} lookup:`, error.message);
        }
      });

    await Promise.all(tasks);
  }
  function classLabel(id) { if (!id) return "Unassigned"; const row = (state.lookups.classes || []).find(x => x.id === id); return row ? `${row.grade_level} · ${row.section}` : String(id).slice(0, 8) + "…"; }
  function studentLabel(id) { if (!id) return "—"; const row = (state.lookups.students || []).find(x => x.id === id); return row ? `${row.full_name} (${row.admission_number || "Student"})` : String(id).slice(0, 8) + "…"; }
  function statCard(label, value, glyph, tone, foot) { return `<div class="card stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon ${tone}">${icon(glyph)}</span></div><div class="stat-value">${esc(value)}</div><div class="stat-foot">${esc(foot)}</div></div>`; }
  function attendanceBars(stats) { const labels = ["present", "absent", "late", "leave"]; const vals = labels.map(k => Number(stats[k] || 0)); const max = Math.max(1, ...vals); return labels.map((k, i) => `<div class="chart-col"><div class="chart-bars"><div class="chart-bar ${i === 1 ? 'alt' : ''}" style="height:${Math.max(5, vals[i] / max * 100)}%" title="${k}: ${vals[i]}"></div></div><span class="chart-label">${k[0].toUpperCase() + k.slice(1)} · ${vals[i]}</span></div>`).join(""); }
  function reportsMarkup(data) { const s = data.summary || {}, f = data.fees?.summary || {}, a = data.attendance?.summary || {}, e = data.examinations?.summary || {}; return `<div class="page-heading"><div><h1>Reports & Insights</h1><p>A consolidated summary of school operations from your live database.</p></div><button class="btn btn-secondary" onclick="window.print()">Print summary</button></div><div class="stats-grid">${statCard("Total users", s.total_users ?? 0, "students", "gold", "Across all roles")}${statCard("Attendance records", a.total ?? 0, "attendance", "green", "All recorded attendance")}${statCard("Invoices", f.invoice_count ?? 0, "fees", "", "Fee invoices")}${statCard("Examinations", e.total ?? 0, "exams", "gold", "All examination records")}</div><div class="dashboard-grid"><div class="card"><div class="card-head"><div><h3>Student & staff overview</h3><p>Current school population</p></div></div><div class="card-body"><table><tbody><tr><td>Active students</td><td><strong>${s.active_students ?? 0}</strong></td></tr><tr><td>Inactive students</td><td><strong>${s.inactive_students ?? 0}</strong></td></tr><tr><td>Active teachers</td><td><strong>${s.active_teachers ?? 0}</strong></td></tr><tr><td>Administrators</td><td><strong>${s.total_admins ?? 0}</strong></td></tr><tr><td>Total class capacity</td><td><strong>${s.total_class_capacity ?? 0}</strong></td></tr></tbody></table></div></div><div class="card"><div class="card-head"><div><h3>Financial overview</h3><p>Fee position</p></div></div><div class="card-body"><table><tbody><tr><td>Total invoiced</td><td><strong>${money(f.total_invoiced)}</strong></td></tr><tr><td>Total collected</td><td><strong>${money(f.total_collected)}</strong></td></tr><tr><td>Outstanding</td><td><strong>${money(f.outstanding_balance)}</strong></td></tr><tr><td>Overdue invoices</td><td><strong>${f.overdue_invoices ?? 0}</strong></td></tr><tr><td>Published exams</td><td><strong>${e.published ?? 0}</strong></td></tr></tbody></table></div></div></div>`; }
  function emptyMarkup(title, desc) { return `<div class="empty-state"><div class="brand-mark" style="margin:auto">WR</div><strong>${esc(title)}</strong><p>${esc(desc)}</p></div>`; }
  const entityConfig = {
    students: { endpoint: "/students", key: "students", title: "Students", add: "Add student", create: "/auth/create-student", fields: ["full_name", "email", "password", "admission_number", "class_id", "date_of_birth", "gender", "phone", "guardian_name", "guardian_phone", "address", "admission_date"], columns: ["Student", "Admission number", "Class", "Status", "Admission date"], search: ["full_name", "admission_number", "email"], editable: ["full_name", "email", "phone", "guardian_name", "guardian_phone", "address", "status", "class_id"], remove: true },
    teachers: { endpoint: "/teachers", key: "teachers", title: "Teachers", add: "Add teacher", create: "/auth/create-teacher", fields: ["full_name", "email", "password", "employee_id", "phone", "qualification", "joining_date"], columns: ["Teacher", "Employee ID", "Email", "Qualification", "Status"], search: ["full_name", "employee_id", "email"], editable: ["full_name", "email", "phone", "qualification", "joining_date", "status", "employee_id"], remove: true },
    classes: { endpoint: "/classes", key: "classes", title: "Classes", add: "Add class", create: "/classes", fields: ["academic_year_id", "grade_level", "section", "class_teacher_id", "room_number", "capacity"], columns: ["Grade / section", "Academic year", "Class teacher", "Room", "Capacity"], search: ["grade_level", "section", "room_number"], editable: ["academic_year_id", "grade_level", "section", "class_teacher_id", "room_number", "capacity"], remove: true },
    subjects: { endpoint: "/subjects", key: "subjects", title: "Subjects", add: "Add subject", create: "/subjects", fields: ["name", "code", "description", "is_active"], columns: ["Subject", "Code", "Description", "Status"], search: ["name", "code"], editable: ["name", "code", "description", "is_active"], remove: true },
    attendance: { endpoint: "/attendance", key: "attendance", title: "Attendance", add: "Mark attendance", create: "/attendance", fields: ["student_id", "attendance_date", "status", "remarks"], columns: ["Student ID", "Date", "Status", "Remarks"], search: ["student_id", "status", "remarks"], editable: ["status", "remarks"], remove: true },
    fees: { endpoint: "/fees/invoices", key: "invoices", title: "Fees & Payments", add: "Create invoice", create: "/fees/invoices", fields: ["student_id", "billing_month", "amount_due", "due_date", "description"], columns: ["Student ID", "Billing month", "Amount due", "Due date", "Status"], search: ["student_id", "status", "description"], editable: ["amount_due", "due_date", "description"], remove: true },
    examinations: { endpoint: "/examinations", key: "examinations", title: "Examinations", add: "Create examination", create: "/examinations", fields: ["academic_year_id", "class_id", "name", "examination_type", "start_date", "end_date", "description"], columns: ["Examination", "Type", "Class", "Start date", "End date", "Status"], search: ["name", "examination_type", "status"], editable: ["name", "examination_type", "start_date", "end_date", "description"], remove: true },
    "academic-years": { endpoint: "/academic-years", key: "academic_years", title: "Academic Years", add: "Add academic year", create: "/academic-years", fields: ["name", "start_date", "end_date", "is_active"], columns: ["Academic year", "Start date", "End date", "Status"], search: ["name"], editable: ["name", "start_date", "end_date", "is_active"], remove: true }
  };
  function displayField(page, row, field) { const val = row[field]; if (field === "status" || field === "is_active") { const status = field === "is_active" ? (val ? "active" : "inactive") : val; return `<span class="status ${esc(String(status || "").toLowerCase())}">${esc(status || "—")}</span>`; } if (["admission_date", "joining_date", "attendance_date", "billing_month", "due_date", "start_date", "end_date"].includes(field)) return date(val); if (field === "amount_due" || field === "amount_paid") return money(val); if (field === "capacity") return esc(val ?? "—"); return esc(val ?? "—"); }
  function cellFor(page, row, index) {
    if (page === "students") return `<td><div class="person-cell"><div class="avatar">${esc(initials(row.full_name))}</div><div><strong>${esc(row.full_name)}</strong><small>${esc(row.email || "Student")}</small></div></div></td><td>${esc(row.admission_number)}</td><td>${esc(classLabel(row.class_id))}</td><td>${displayField(page, row, "status")}</td><td>${date(row.admission_date)}</td>`;
    if (page === "teachers") return `<td><div class="person-cell"><div class="avatar">${esc(initials(row.full_name))}</div><div><strong>${esc(row.full_name)}</strong><small>${esc(row.phone || "Teacher")}</small></div></div></td><td>${esc(row.employee_id)}</td><td>${esc(row.email || "—")}</td><td>${esc(row.qualification || "—")}</td><td>${displayField(page, row, "status")}</td>`;
    if (page === "attendance") return `<td>${esc(studentLabel(row.student_id))}</td><td>${date(row.attendance_date)}</td><td>${displayField(page, row, "status")}</td><td>${esc(row.remarks || "—")}</td>`;
    const fields = { classes: ["grade_level", "section", "academic_year_id", "class_teacher_id", "room_number", "capacity"], subjects: ["name", "code", "description", "is_active"], attendance: ["student_id", "attendance_date", "status", "remarks"], fees: ["student_id", "billing_month", "amount_due", "due_date", "status"], examinations: ["name", "examination_type", "class_id", "start_date", "end_date", "status"], "academic-years": ["name", "start_date", "end_date", "is_active"] }[page];
    if (page === "fees") return `<td>${esc(studentLabel(row.student_id))}</td><td>${date(row.billing_month)}</td><td><strong>${money(row.amount_due)}</strong></td><td>${date(row.due_date)}</td><td>${displayField(page, row, "status")}</td>`;
    if (page === "examinations") { const cls = (state.lookups.classes || []).find(x => x.id === row.class_id); return `<td><strong>${esc(row.name)}</strong></td><td>${esc(row.examination_type || "—")}</td><td>${esc(cls ? `${cls.grade_level} · ${cls.section}` : String(row.class_id || "").slice(0, 8) + "…")}</td><td>${date(row.start_date)}</td><td>${date(row.end_date)}</td><td>${displayField(page, row, "status")}</td>`; }
    if (page === "classes") { const year = (state.lookups["academic-years"] || []).find(x => x.id === row.academic_year_id); const teacher = (state.lookups.teachers || []).find(x => x.id === row.class_teacher_id); return `<td><strong>${esc(row.grade_level)} · ${esc(row.section)}</strong></td><td>${esc(year?.name || String(row.academic_year_id || "").slice(0, 8) + "…")}</td><td>${esc(teacher?.full_name || "Not assigned")}</td><td>${esc(row.room_number || "—")}</td><td>${esc(row.capacity ?? "—")}</td>`; }
    return fields.map(field => `<td>${field === "name" && page === "academic-years" ? `<strong>${esc(row[field])}</strong>` : displayField(page, row, field)}</td>`).join("");
  }
  function entityMarkup(page, rows, subtitle) {
    const c = entityConfig[page]; const title = c.title; const headers = c.columns.map(h => `<th>${h}</th>`).join(""); const body = rows.length ? rows.map((row, i) => `<tr data-row="${i}">${cellFor(page, row, i)}<td><div class="row-actions">${page === "fees" ? `<button class="action-btn payment-action" data-payment="${i}" title="Record payment" aria-label="Record payment">${icon("payment")}</button>` : ""}<button class="action-btn" data-edit="${i}" title="Edit">${icon("edit")}</button><button class="action-btn" data-delete="${i}" title="Delete">${icon("trash")}</button></div></td></tr>`).join("") : "";
    return `<div class="page-heading"><div><h1>${title}</h1><p>${esc(subtitle)}</p></div><div class="heading-actions"><button class="btn btn-primary" id="add-record">${icon("plus")} ${c.add}</button></div></div><div class="card table-card"><div class="card-head"><div><h3>${title} directory</h3><p>${rows.length} record${rows.length === 1 ? "" : "s"} retrieved from the school database</p></div><div class="table-tools"><div class="search-box"><input id="table-search" type="search" placeholder="Search ${title.toLowerCase()}…" aria-label="Search ${title}"></div><button class="btn btn-secondary btn-sm" id="export-records">Export CSV</button><button class="btn btn-secondary btn-sm" id="table-refresh">${icon("refresh")} Refresh</button></div></div>${rows.length ? `<div class="table-wrap"><table><thead><tr>${headers}<th>Actions</th></tr></thead><tbody id="table-body">${body}</tbody></table></div><div class="pagination"><span>Showing ${rows.length} record${rows.length === 1 ? "" : "s"}</span><span>Live data · White Rose database</span></div>` : emptyMarkup(`No ${title.toLowerCase()} found`, `Records will appear here when they are available in your database.`)}</div>`;
  }
  function bindCommon() { document.querySelectorAll("[data-quick]").forEach(b => b.addEventListener("click", () => navigate(b.dataset.quick))); $("#dashboard-refresh")?.addEventListener("click", () => loadPage(true)); }
  function bindEntity(page) {
    const c = entityConfig[page]; $("#add-record")?.addEventListener("click", () => openForm(page)); $("#table-refresh")?.addEventListener("click", () => loadPage(true)); $("#export-records")?.addEventListener("click", () => exportCsv(page)); $("#table-search")?.addEventListener("input", e => { const q = e.target.value.toLowerCase(); $("#table-body")?.querySelectorAll("tr").forEach((tr, i) => { const row = state.cache[page][i] || {}; tr.hidden = !c.search.some(k => String(row[k] ?? "").toLowerCase().includes(q)); }); });
    document.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => openForm(page, Number(b.dataset.edit)))); document.querySelectorAll("[data-delete]").forEach(b => b.addEventListener("click", () => deleteRecord(page, Number(b.dataset.delete)))); document.querySelectorAll("[data-payment]").forEach(b => b.addEventListener("click", () => openPaymentForm(Number(b.dataset.payment))));
  }
  function exportCsv(page) { const rows = state.cache[page] || []; if (!rows.length) { toast("There are no records to export.", "error"); return; } const keys = Object.keys(rows[0]); const quote = v => '"' + String(v ?? "").replaceAll('"', '""') + '"'; const csv = [keys.map(quote).join(","), ...rows.map(row => keys.map(k => quote(row[k])).join(","))].join("\r\n"); const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `white-rose-${page}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(url); toast("CSV export downloaded."); }
  function openPaymentForm(index) { const invoice = state.cache.fees?.[index]; if (!invoice?.id) return; const modal = document.createElement("div"); modal.className = "modal-backdrop"; modal.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><h3>Record fee payment</h3><p>${esc(studentLabel(invoice.student_id))} · Invoice ${esc(String(invoice.id).slice(0, 8))}</p></div><button class="icon-btn" type="button" data-close>${icon("close")}</button></div><form id="payment-form"><div class="modal-body"><div class="payment-summary"><span>Invoice amount</span><strong>${money(invoice.amount_due)}</strong><span>Due date</span><strong>${date(invoice.due_date)}</strong></div><div class="form-grid"><div class="field"><label>Amount received (PKR) *</label><input name="amount_paid" type="number" min="0.01" step="0.01" required></div><div class="field"><label>Payment date *</label><input name="payment_date" type="date" value="${new Date().toISOString().slice(0, 10)}" required></div><div class="field"><label>Payment method *</label><select name="payment_method" required><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="online">Online</option><option value="cheque">Cheque</option></select></div><div class="field"><label>Transaction reference</label><input name="transaction_reference" placeholder="Optional reference"></div></div></div><div class="modal-foot"><button type="button" class="btn btn-secondary" data-close>Cancel</button><button type="submit" class="btn btn-primary">Save payment</button></div></form></div>`; document.body.append(modal); modal.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal.remove())); modal.addEventListener("click", e => { if (e.target === modal) modal.remove(); }); modal.querySelector("form").addEventListener("submit", async e => { e.preventDefault(); const btn = e.currentTarget.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Saving…"; const fd = new FormData(e.currentTarget); const payload = { amount_paid: Number(fd.get("amount_paid")), payment_date: fd.get("payment_date"), payment_method: fd.get("payment_method"), transaction_reference: fd.get("transaction_reference") || null }; try { await api(`/fees/invoices/${encodeURIComponent(invoice.id)}/payments`, { method: "POST", body: JSON.stringify(payload) }); modal.remove(); toast("Payment recorded successfully. Invoice balance was recalculated."); await loadPage(true); } catch (err) { toast(err.message, "error"); btn.disabled = false; btn.textContent = "Save payment"; } }); }

  function fieldMarkup(page, field, value = "", edit = false) {
    const labels = { full_name: "Full name", email: "Email address", password: "Initial password", admission_number: "Admission number", class_id: "Class ID (optional)", date_of_birth: "Date of birth", gender: "Gender", phone: "Phone number", guardian_name: "Guardian name", guardian_phone: "Guardian phone", address: "Address", admission_date: "Admission date", employee_id: "Employee ID", qualification: "Qualification", joining_date: "Joining date", academic_year_id: "Academic year ID", grade_level: "Grade / level", section: "Section", class_teacher_id: "Class teacher ID (optional)", room_number: "Room number", capacity: "Capacity", name: "Name", code: "Code", description: "Description", is_active: "Active", student_id: "Student ID", attendance_date: "Attendance date", status: "Status", remarks: "Remarks", billing_month: "Billing month (first day)", amount_due: "Amount due (PKR)", due_date: "Due date", examination_type: "Examination type", start_date: "Start date", end_date: "End date" };
    const requiredFields = ["full_name", "email", "password", "admission_number", "employee_id", "academic_year_id", "grade_level", "section", "name", "student_id", "attendance_date", "status", "billing_month", "amount_due", "due_date", "class_id", "examination_type", "start_date", "end_date"];
    const relationOptions = {
      class_id: (state.lookups.classes || []).map(x => ({ value: x.id, label: `${x.grade_level} · ${x.section}` })),
      academic_year_id: (state.lookups["academic-years"] || []).map(x => ({ value: x.id, label: `${x.name}${x.is_active ? " · Active" : ""}` })),
      class_teacher_id: (state.lookups.teachers || []).filter(x => x.status === "active").map(x => ({ value: x.id, label: x.full_name })),
      student_id: (state.lookups.students || []).map(x => ({ value: x.id, label: `${x.full_name} · ${x.admission_number}` }))
    };
    if (relationOptions[field]) { const optional = ["class_id", "class_teacher_id"].includes(field); const selected = value || (field === "academic_year_id" ? (state.lookups["academic-years"] || []).find(x => x.is_active)?.id : ""); const options = relationOptions[field].map(x => `<option value="${esc(x.value)}" ${String(selected) === String(x.value) ? "selected" : ""}>${esc(x.label)}</option>`).join(""); return `<div class="field"><label>${labels[field] || field}${optional ? "" : " *"}</label><select name="${field}" ${optional ? "" : "required"}><option value="">${optional ? "Not assigned" : "Select an option"}</option>${options}</select></div>`; }
    let type = "text", extra = ""; if (["date_of_birth", "admission_date", "joining_date", "attendance_date", "due_date", "start_date", "end_date"].includes(field)) type = "date"; if (field === "billing_month") type = "date"; if (field === "email") type = "email"; if (field === "password") type = "password"; if (field === "amount_due" || field === "capacity") type = "number";
    if (field === "gender") extra = '<option value="">Select gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>';
    if (field === "status") { const opts = page === "attendance" ? ["present", "absent", "late", "leave"] : page === "examinations" ? ["draft", "scheduled", "completed", "published"] : page === "fees" ? ["unpaid", "partial", "paid", "overdue"] : page === "teachers" ? ["active", "inactive"] : ["active", "inactive", "graduated"]; extra = opts.map(v => `<option value="${v}" ${String(value) === v ? "selected" : ""}>${v[0].toUpperCase() + v.slice(1)}</option>`).join(""); }
    if (field === "examination_type") extra = ["monthly", "midterm", "final", "quiz", "annual", "other"].map(v => `<option value="${v}" ${value === v ? "selected" : ""}>${v[0].toUpperCase() + v.slice(1)}</option>`).join("");
    if (field === "is_active") { const defaultActive = value === undefined ? page === "subjects" : value; return `<div class="field"><label>${labels[field]}</label><select name="${field}"><option value="true" ${defaultActive === true ? "selected" : ""}>Yes</option><option value="false" ${defaultActive === false ? "selected" : ""}>No</option></select></div>`; }
    const required = requiredFields.includes(field) && !(page === "students" && field === "class_id") && (!edit || field !== "password"); const val = value ?? ""; const textarea = ["address", "description", "remarks"].includes(field); const select = Boolean(extra);
    return `<div class="field ${textarea ? "full" : ""}"><label>${labels[field] || field}${required ? " *" : ""}</label>${textarea ? `<textarea name="${field}" ${required ? "required" : ""}>${esc(val)}</textarea>` : select ? `<select name="${field}" ${required ? "required" : ""}>${extra}</select>` : `<input name="${field}" type="${type}" value="${esc(val)}" ${required ? "required" : ""} ${field === "capacity" ? "min=1" : ""} ${field === "amount_due" ? "min=0 step=0.01" : ""} ${field === "password" && !edit ? "minlength=8" : ""} placeholder="${field === "password" ? "At least 8 characters" : "Enter " + (labels[field] || field).toLowerCase()}">`}</div>`;
  }
  async function openForm(page, index = null) {
    await ensureLookups(page); const c = entityConfig[page], editing = index !== null, row = editing ? state.cache[page][index] : {}; const fields = editing ? c.editable : c.fields; const title = editing ? `Edit ${c.title.slice(0, -1)}` : c.add; const body = fields.map(f => fieldMarkup(page, f, row[f], editing)).join(""); const modal = document.createElement("div"); modal.className = "modal-backdrop"; modal.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><h3>${title}</h3><p>${editing ? "Update the selected record." : "Complete the details below. Required fields are marked."}</p></div><button class="icon-btn" type="button" data-close>${icon("close")}</button></div><form id="record-form"><div class="modal-body"><div class="form-grid">${body}</div>${page === "students" && !editing || page === "teachers" && !editing ? '<p class="field-hint" style="margin-top:13px">An account will be created so the user can sign in to their own portal. Keep the initial password secure and share it privately.</p>' : ''}</div><div class="modal-foot"><button type="button" class="btn btn-secondary" data-close>Cancel</button><button type="submit" class="btn btn-primary">${editing ? "Save changes" : "Create record"}</button></div></form></div>`;
    document.body.append(modal); state.modal = modal; modal.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal.remove())); modal.addEventListener("click", e => { if (e.target === modal) modal.remove(); }); modal.querySelector("form").addEventListener("submit", async e => {
      e.preventDefault(); const btn = e.currentTarget.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Saving…"; const fd = new FormData(e.currentTarget), payload = {}; fields.forEach(f => { if (fd.has(f)) { let v = fd.get(f); if (f === "is_active") v = v === "true"; if (["capacity", "amount_due"].includes(f)) v = Number(v); if (v !== "") payload[f] = v; else if (["class_id", "class_teacher_id", "phone", "qualification", "joining_date", "description", "remarks", "room_number"].includes(f)) payload[f] = null; } });
      try { if (editing) await api(`${c.endpoint}/${encodeURIComponent(row.id)}`, { method: "PUT", body: JSON.stringify(payload) }); else await api(c.create, { method: "POST", body: JSON.stringify(payload) }); modal.remove(); toast(editing ? "Record updated successfully." : "Record created successfully."); await loadPage(true); }
      catch (err) { toast(err.message, "error"); btn.disabled = false; btn.textContent = editing ? "Save changes" : "Create record"; }
    });
  }
  async function deleteRecord(page, index) { const c = entityConfig[page], row = state.cache[page][index]; if (!row?.id) return; const label = row.full_name || row.name || row.employee_id || row.admission_number || row.grade_level || "this record"; if (!confirm(`Are you sure you want to delete/deactivate ${label}? This action may not be reversible.`)) return; try { await api(`${c.endpoint}/${encodeURIComponent(row.id)}`, { method: "DELETE" }); toast("Request completed successfully."); await loadPage(true); } catch (error) { toast(error.message, "error"); } }
  // Role-specific portals: built on the existing protected API endpoints.
  const roleNavigation = {
    teacher: [
      ["dashboard", "Overview", "dashboard"], ["classes", "My classes", "classes"], ["students", "My students", "students"],
      ["attendance", "Attendance", "attendance"], ["examinations", "Examinations", "exams"], ["marks", "Marks & results", "reports"], ["profile", "My profile", "settings"]
    ],
    student: [
      ["dashboard", "Overview", "dashboard"], ["attendance", "My attendance", "attendance"], ["fees", "Fees & payments", "fees"],
      ["results", "Examination results", "exams"], ["profile", "My profile", "settings"]
    ]
  };
  const roleTitles = {
    teacher: { dashboard: "Teacher dashboard", classes: "My classes", students: "My students", attendance: "Attendance", examinations: "Examinations", "marks": "Marks & results", profile: "My profile" },
    student: { dashboard: "Student dashboard", attendance: "My attendance", fees: "Fees & payments", results: "Examination results", profile: "My profile" }
  };
  function rolePortalShell(role) {
    const isTeacher = role === "teacher", name = state.user?.full_name || (isTeacher ? "Teacher" : "Student"), theme = document.documentElement.dataset.theme;
    const nav = (roleNavigation[role] || []).map(([key, label, glyph]) => `<button class="nav-link ${state.page === key ? "active" : ""}" data-role-page="${key}"><span class="nav-icon">${icon(glyph)}</span><span>${label}</span></button>`).join("");
    app.innerHTML = `<div class="layout role-layout"><aside class="sidebar" id="sidebar"><div class="brand">${brandLogo("light")}<div><div class="brand-name">White Rose</div><div class="brand-sub">School Management</div></div></div><div class="nav-label">${isTeacher ? "Teaching workspace" : "Student workspace"}</div><nav class="nav-list">${nav}</nav><div class="sidebar-bottom"><div class="sidebar-note"><strong>“Learning with purpose.”</strong><span>${isTeacher ? "Inspiring learners, one lesson at a time." : "Your learning journey, all in one place."}</span></div><div class="sidebar-user"><div class="avatar">${esc(initials(name))}</div><div><strong>${esc(name)}</strong><small>${isTeacher ? "Teacher" : "Student"} portal</small></div></div></div></aside><main class="main-area"><header class="topbar"><div class="topbar-left"><button class="icon-btn mobile-menu" id="mobile-menu" aria-label="Open menu">${icon("menu")}</button><div><div class="eyebrow">White Rose / ${isTeacher ? "Teaching" : "Learning"}</div><div class="topbar-title" id="role-topbar-title">${roleTitles[role][state.page] || "Dashboard"}</div></div></div><div class="topbar-actions"><button class="icon-btn" id="theme-toggle" aria-label="Toggle theme">${icon(theme === "dark" ? "sun" : "moon")}</button><button class="icon-btn" id="role-refresh" aria-label="Refresh">${icon("refresh")}</button><div class="top-user"><div class="avatar">${esc(initials(name))}</div><div class="user-copy"><strong>${esc(name)}</strong><small>${isTeacher ? "Teacher" : "Student"}</small></div></div><button class="icon-btn" id="logout-btn" aria-label="Sign out">${icon("logout")}</button></div></header><section class="content" id="page-content"><div class="loading-state">Preparing your workspace…</div></section></main></div>`;
    app.querySelectorAll("[data-role-page]").forEach(btn => btn.addEventListener("click", () => navigateRolePage(btn.dataset.rolePage)));
    $("#theme-toggle").addEventListener("click", setTheme); $("#role-refresh").addEventListener("click", () => loadRolePortalPage(true));
    $("#logout-btn").addEventListener("click", () => logout(true)); $("#mobile-menu").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  }
  function navigateRolePage(page) { const role = state.user?.role; if (!roleTitles[role]?.[page]) return; state.page = page; rolePortalShell(role); loadRolePortalPage(); }
  async function loadRolePortalPage(force = false) {
    const role = state.user?.role, host = $("#page-content"); if (!host || !roleTitles[role]) return;
    const title = roleTitles[role][state.page] || "Dashboard"; $("#role-topbar-title").textContent = title; host.innerHTML = `<div class="loading-state">Loading ${esc(title.toLowerCase())}…</div>`;
    try {
      if (force || !state.portalData) { const result = await api(role === "teacher" ? "/teacher/dashboard" : "/student/dashboard"); state.portalData = result; }
      const d = state.portalData;
      if (role === "teacher") host.innerHTML = teacherPageMarkup(state.page, d);
      else host.innerHTML = studentPageMarkup(state.page, d);
      bindRolePortalPage(role, state.page, d);
    } catch (error) { host.innerHTML = `<div class="page-heading"><div><h1>${esc(title)}</h1><p>Your portal information could not be loaded.</p></div></div><div class="card error-state">${esc(error.message)}<br><br><button class="btn btn-secondary" id="role-retry">Try again</button></div>`; $("#role-retry")?.addEventListener("click", () => loadRolePortalPage(true)); }
  }
  function roleWelcome(name, sub, meta = "") { return `<div class="page-heading"><div><h1>${esc(name)}</h1><p>${esc(sub)}</p></div>${meta ? `<span class="role-meta">${esc(meta)}</span>` : ""}</div>`; }
  function roleStat(label, value, glyph, tone = "") { return `<div class="card stat-card"><div class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}">${icon(glyph)}</span></div><div class="stat-value">${esc(value ?? 0)}</div></div>`; }
  function roleTable(headers, rows, emptyTitle, emptyText) { return rows.length ? `<div class="table-wrap"><table><thead><tr>${headers.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>` : emptyMarkup(emptyTitle, emptyText); }
  function teacherPageMarkup(page, d) {
    const t = d.teacher || {}, summary = d.summary || {}, classes = d.classes || [], students = d.students || [], exams = d.examinations || [], subjects = d.assigned_subjects || [], attendance = d.attendance || {}, marks = d.marks || {};
    if (page === "dashboard") return `${roleWelcome(`Welcome, ${(t.full_name || "Teacher").split(" ")[0]}.`, "Here is your teaching workspace at a glance.", "TEACHER PORTAL")}<div class="welcome-banner"><div class="welcome-copy"><div class="eyebrow">Your teaching workspace</div><h2>Make every lesson count.</h2><p>Review your classes, support your students and keep learning on track.</p></div><div class="welcome-meta"><span>Employee ID</span><strong>${esc(t.employee_id || "—")}</strong></div></div><div class="stats-grid">${roleStat("Assigned classes", summary.assigned_classes, "classes", "gold")}${roleStat("Active students", summary.active_students, "students", "green")}${roleStat("Subject assignments", summary.subject_assignments, "subjects")}${roleStat("Examinations", summary.examinations, "exams", "gold")}</div><div class="dashboard-grid"><div class="card"><div class="card-head"><div><h3>My classes</h3><p>Your class-teacher and subject-teacher assignments</p></div><button class="btn btn-secondary btn-sm" data-role-quick="classes">View all</button></div>${roleTable(["Class", "Assignment", "Students"], classes.slice(0, 6).map(c => `<tr><td><strong>${esc(c.grade_level)} · ${esc(c.section)}</strong></td><td><span class="status ${c.assignment_type === "class_teacher" ? "published" : "pending"}">${esc(String(c.assignment_type || "").replaceAll("_", " "))}</span></td><td>${esc(c.student_count)}</td></tr>`), "No classes assigned", "Your assigned classes will appear here.")}</div><div class="card"><div class="card-head"><div><h3>Assigned subjects</h3><p>Your teaching responsibilities</p></div></div><div class="card-body">${subjects.length ? `<div class="activity-list">${subjects.slice(0, 6).map(s => `<div class="activity-item"><span class="activity-dot"></span><div><strong>${esc(s.subject?.name || "Subject")}</strong><small>${esc(classes.find(c => c.id === s.class_id) ? `${classes.find(c => c.id === s.class_id).grade_level} · ${classes.find(c => c.id === s.class_id).section}` : "Assigned class")}</small></div></div>`).join("")}</div>` : emptyMarkup("No subjects assigned", "Subject assignments will appear here.")}</div></div></div><div class="dashboard-grid dashboard-lower" style="margin-top:17px"><div class="card"><div class="card-head"><div><h3>Attendance overview</h3><p>Records for your class-teacher classes</p></div><button class="btn btn-secondary btn-sm" data-role-quick="attendance">Open attendance</button></div><div class="card-body"><div class="stats-grid compact-stats">${roleStat("Present", attendance.summary?.present || 0, "attendance", "green")}${roleStat("Absent", attendance.summary?.absent || 0, "attendance")}${roleStat("Late", attendance.summary?.late || 0, "attendance", "gold")}</div></div></div><div class="card"><div class="card-head"><div><h3>Recent marks</h3><p>Recently entered examination marks</p></div><button class="btn btn-secondary btn-sm" data-role-quick="marks">Open marks</button></div><div class="card-body">${(marks.recent_entries || []).length ? `<div class="activity-list">${marks.recent_entries.slice(0, 5).map(m => `<div class="activity-item"><span class="activity-dot"></span><div><strong>${esc(m.student?.full_name || "Student")}</strong><small>${esc(m.subject?.name || "Subject")} · ${esc(m.examination?.name || "Examination")}</small></div><span class="activity-date">${esc(m.marks_obtained ?? 0)} / ${esc(m.maximum_marks ?? 0)}</span></div>`).join("")}</div>` : emptyMarkup("No marks entered", "Marks you record will appear here.")}</div></div></div>`;
    if (page === "classes") return `${roleWelcome("My classes", "Your assigned classes and student counts.")}<div class="role-card-grid">${classes.map(c => `<article class="card role-info-card"><span class="role-card-icon">${icon("classes")}</span><div><h3>${esc(c.grade_level)} · ${esc(c.section)}</h3><p>${esc(c.room_number || "Room not set")} · Capacity ${esc(c.capacity ?? "—")}</p><span class="status ${c.assignment_type === "class_teacher" ? "published" : "pending"}">${esc(String(c.assignment_type || "").replaceAll("_", " "))}</span></div><strong class="role-count">${esc(c.student_count || 0)}<small>students</small></strong></article>`).join("") || emptyMarkup("No assigned classes", "Ask the school administrator to review your teaching assignments.")}</div>`;
    if (page === "students") return `${roleWelcome("My students", "Active students in the classes assigned to you.")}<div class="card table-card"><div class="card-head"><div><h3>Student directory</h3><p>${students.length} student records available in your teaching scope</p></div><div class="search-box"><input id="role-search" type="search" placeholder="Search students…"></div></div>${roleTable(["Student", "Admission number", "Class", "Gender", "Status"], students.map(s => `<tr><td><div class="person-cell"><div class="avatar">${esc(initials(s.full_name))}</div><div><strong>${esc(s.full_name)}</strong><small>Student</small></div></div></td><td>${esc(s.admission_number)}</td><td>${esc(classes.find(c => c.id === s.class_id) ? `${classes.find(c => c.id === s.class_id).grade_level} · ${classes.find(c => c.id === s.class_id).section}` : "—")}</td><td>${esc(s.gender || "—")}</td><td><span class="status">${esc(s.status || "active")}</span></td></tr>`), "No students found", "Students in your assigned classes will appear here.")}</div>`;
    if (page === "attendance") { const classTeacherClasses = classes.filter(c => c.assignment_type === "class_teacher"), canMark = classTeacherClasses.length > 0; return `${roleWelcome("Attendance", "Review attendance and record attendance for your class-teacher classes.")}<div class="notice role-notice">Attendance recording is available for classes where you are assigned as class teacher. Subject-teacher assignments may have read-only attendance access.</div>${canMark ? `<div class="card role-form-card"><div class="card-head"><div><h3>Record attendance</h3><p>Select a student, date and attendance status.</p></div></div><div class="card-body"><form id="teacher-attendance-form" class="form-grid"><div class="field"><label>Student *</label><select name="student_id" required><option value="">Select student</option>${students.filter(s => classTeacherClasses.some(c => c.id === s.class_id)).map(s => `<option value="${esc(s.id)}">${esc(s.full_name)} · ${esc(s.admission_number)}</option>`).join("")}</select></div><div class="field"><label>Date *</label><input name="attendance_date" type="date" value="${new Date().toISOString().slice(0, 10)}" required></div><div class="field"><label>Status *</label><select name="status" required><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="leave">Leave</option></select></div><div class="field"><label>Remarks</label><input name="remarks" placeholder="Optional note"></div><div class="field full"><button class="btn btn-primary" type="submit">Save attendance</button></div></form></div></div>` : ""}<div class="card table-card" style="margin-top:17px"><div class="card-head"><div><h3>Recent attendance</h3><p>Latest records returned for your authorised classes</p></div></div>${roleTable(["Date", "Student ID", "Status", "Remarks"], (attendance.recent_records || []).map(r => `<tr><td>${date(r.attendance_date)}</td><td>${esc(r.student_id)}</td><td><span class="status ${esc(r.status)}">${esc(r.status)}</span></td><td>${esc(r.remarks || "—")}</td></tr>`), "No attendance records", "Attendance records will appear here once available.")}</div>`; }
    if (page === "examinations") return `${roleWelcome("Examinations", "Examinations associated with your assigned classes.")}<div class="card table-card">${roleTable(["Examination", "Type", "Class", "Dates", "Status"], exams.map(e => `<tr><td><strong>${esc(e.name)}</strong></td><td>${esc(e.examination_type || "—")}</td><td>${esc(classes.find(c => c.id === e.class_id) ? `${classes.find(c => c.id === e.class_id).grade_level} · ${classes.find(c => c.id === e.class_id).section}` : "—")}</td><td>${date(e.start_date)} – ${date(e.end_date)}</td><td><span class="status ${esc(e.status)}">${esc(e.status)}</span></td></tr>`), "No examinations", "Examinations for your assigned classes will appear here.")}</div>`;
    if (page === "marks") return `${roleWelcome("Marks & results", "Review marks and enter results for examinations you are authorised to manage.")}<div class="notice role-notice">Marks can only be changed while an examination is not completed or published. Published results are locked.</div><div class="card role-form-card"><div class="card-head"><div><h3>Record examination marks</h3><p>Choose an examination and subject to load its class roster.</p></div></div><div class="card-body"><form id="teacher-marks-form" class="form-grid"><div class="field"><label>Examination *</label><select name="examination_id" required><option value="">Select examination</option>${exams.filter(e => !["completed", "published"].includes(e.status)).map(e => `<option value="${esc(e.id)}">${esc(e.name)} · ${esc(e.status)}</option>`).join("")}</select></div><div class="field"><label>Examination subject *</label><select name="examination_subject_id" required disabled><option value="">Select examination first</option></select></div><div class="field full"><button class="btn btn-secondary" type="button" id="load-mark-roster">Load student marks</button></div></form><div id="marks-roster" class="role-roster"></div></div></div><div class="card table-card" style="margin-top:17px"><div class="card-head"><div><h3>Recent marks entries</h3><p>Your latest recorded results</p></div></div>${roleTable(["Student", "Subject", "Examination", "Marks", "Status"], (marks.recent_entries || []).map(m => `<tr><td>${esc(m.student?.full_name || "Student")}</td><td>${esc(m.subject?.name || "—")}</td><td>${esc(m.examination?.name || "—")}</td><td>${esc(m.marks_obtained ?? 0)} / ${esc(m.maximum_marks ?? 0)}</td><td><span class="status">${esc(m.result_status || "present")}</span></td></tr>`), "No marks entries", "Marks you enter will appear here.")}</div>`;
    return `${roleWelcome("My profile", "Your staff information.")}<div class="card profile-card"><div class="profile-hero"><div class="avatar profile-avatar">${esc(initials(t.full_name))}</div><div><h2>${esc(t.full_name || "Teacher")}</h2><p>${esc(t.employee_id || "—")} · Teacher</p></div></div><div class="profile-details">${profileItem("Email", t.email)}${profileItem("Phone", t.phone)}${profileItem("Qualification", t.qualification)}${profileItem("Joining date", date(t.joining_date))}${profileItem("Account status", t.status)}</div></div>`;
  }
  function studentPageMarkup(page, d) {
    const s = d.student || {}, cls = d.class || {}, a = d.attendance || {}, fees = d.fees || {}, results = d.examinations || {};
    if (page === "dashboard") return `${roleWelcome(`Welcome, ${(s.full_name || "Student").split(" ")[0]}.`, "Your school information, progress and updates in one place.", "STUDENT PORTAL")}<div class="welcome-banner"><div class="welcome-copy"><div class="eyebrow">Your learning journey</div><h2>Keep growing. Keep shining.</h2><p>Stay up to date with attendance, fee information and published examination results.</p></div><div class="welcome-meta"><span>Class / section</span><strong>${esc(cls.grade_level ? `${cls.grade_level} · ${cls.section}` : "Not assigned")}</strong></div></div><div class="stats-grid">${roleStat("Attendance", `${a.summary?.attendance_percentage ?? 0}%`, "attendance", "green")}${roleStat("Present days", a.summary?.present ?? 0, "dashboard", "gold")}${roleStat("Outstanding fees", money(fees.summary?.outstanding_balance), "fees")}${roleStat("Published results", results.total_results ?? 0, "exams", "gold")}</div><div class="dashboard-grid"><div class="card"><div class="card-head"><div><h3>Recent attendance</h3><p>Your latest attendance records</p></div><button class="btn btn-secondary btn-sm" data-role-quick="attendance">View all</button></div>${roleTable(["Date", "Status", "Remarks"], (a.recent_records || []).slice(0, 6).map(r => `<tr><td>${date(r.attendance_date)}</td><td><span class="status ${esc(r.status)}">${esc(r.status)}</span></td><td>${esc(r.remarks || "—")}</td></tr>`), "No attendance yet", "Your attendance history will appear here.")}</div><div class="card"><div class="card-head"><div><h3>Fee summary</h3><p>Your current fee position</p></div><button class="btn btn-secondary btn-sm" data-role-quick="fees">View fees</button></div><div class="card-body"><div class="payment-summary"><span>Total invoiced</span><strong>${money(fees.summary?.total_invoiced)}</strong><span>Total paid</span><strong>${money(fees.summary?.total_paid)}</strong><span>Outstanding</span><strong>${money(fees.summary?.outstanding_balance)}</strong><span>Unpaid invoices</span><strong>${esc(fees.summary?.unpaid_invoices ?? 0)}</strong></div></div></div></div><div class="card" style="margin-top:17px"><div class="card-head"><div><h3>Latest published results</h3><p>Only results released by the school are shown</p></div><button class="btn btn-secondary btn-sm" data-role-quick="results">View results</button></div>${roleTable(["Examination", "Subject result", "Marks", "Outcome"], (results.results || []).slice(0, 5).map(r => `<tr><td>${esc(r.examination?.name || "Examination")}</td><td>Published subject result</td><td>${esc(r.marks_obtained ?? 0)} / ${esc(r.maximum_marks ?? 0)}</td><td><span class="status ${r.result === "fail" ? "absent" : "published"}">${esc(r.result || "pending")}</span></td></tr>`), "No results published", "Your examination results will appear here after publication.")}</div>`;
    if (page === "attendance") return `${roleWelcome("My attendance", "Your personal attendance history.")}<div class="stats-grid">${roleStat("Attendance rate", `${a.summary?.attendance_percentage ?? 0}%`, "attendance", "green")}${roleStat("Present", a.summary?.present ?? 0, "dashboard", "green")}${roleStat("Absent", a.summary?.absent ?? 0, "attendance")}${roleStat("Late", a.summary?.late ?? 0, "attendance", "gold")}</div><div class="card table-card">${roleTable(["Date", "Status", "Remarks"], (a.recent_records || []).map(r => `<tr><td>${date(r.attendance_date)}</td><td><span class="status ${esc(r.status)}">${esc(r.status)}</span></td><td>${esc(r.remarks || "—")}</td></tr>`), "No attendance records", "Your attendance records will be displayed here.")}</div>`;
    if (page === "fees") return `${roleWelcome("Fees & payments", "Review your invoices, payments and outstanding balance.")}<div class="stats-grid">${roleStat("Total invoiced", money(fees.summary?.total_invoiced), "fees", "gold")}${roleStat("Total paid", money(fees.summary?.total_paid), "fees", "green")}${roleStat("Outstanding", money(fees.summary?.outstanding_balance), "fees")}${roleStat("Unpaid invoices", fees.summary?.unpaid_invoices ?? 0, "reports", "gold")}</div><div class="card table-card"><div class="card-head"><div><h3>Fee invoices</h3><p>Invoice information maintained by the school office</p></div></div>${roleTable(["Billing month", "Description", "Amount due", "Amount paid", "Balance", "Due date", "Status"], (fees.invoices || []).map(i => `<tr><td>${date(i.billing_month)}</td><td>${esc(i.description || "School fee")}</td><td>${money(i.amount_due)}</td><td>${money(i.amount_paid)}</td><td><strong>${money(i.outstanding_balance)}</strong></td><td>${date(i.due_date)}</td><td><span class="status ${i.outstanding_balance > 0 ? "pending" : "paid"}">${esc(i.status || "unpaid")}</span></td></tr>`), "No fee invoices", "Your fee invoices will appear here when issued.")}</div><div class="card table-card" style="margin-top:17px"><div class="card-head"><div><h3>Recent payments</h3><p>Payments recorded by the school</p></div></div>${roleTable(["Date", "Method", "Amount"], (fees.recent_payments || []).map(p => `<tr><td>${date(p.payment_date)}</td><td>${esc(String(p.payment_method || "—").replaceAll("_", " "))}</td><td><strong>${money(p.amount_paid)}</strong></td></tr>`), "No payments recorded", "Payment history will appear here.")}</div>`;
    if (page === "results") return `${roleWelcome("Examination results", "Your results from examinations published by the school.")}<div class="notice role-notice">Draft, scheduled and unpublished examination marks are not displayed in the student portal.</div><div class="card table-card">${roleTable(["Examination", "Type", "Dates", "Marks", "Passing marks", "Outcome", "Remarks"], (results.results || []).map(r => `<tr><td><strong>${esc(r.examination?.name || "Examination")}</strong></td><td>${esc(r.examination?.examination_type || "—")}</td><td>${date(r.examination?.start_date)} – ${date(r.examination?.end_date)}</td><td>${esc(r.marks_obtained ?? 0)} / ${esc(r.maximum_marks ?? 0)}</td><td>${esc(r.passing_marks ?? "—")}</td><td><span class="status ${r.result === "fail" ? "absent" : "published"}">${esc(r.result || "pending")}</span></td><td>${esc(r.remarks || "—")}</td></tr>`), "No published results", "Your results will be visible here after the school publishes them.")}</div>`;
    return `${roleWelcome("My profile", "Your student and guardian information.")}<div class="card profile-card"><div class="profile-hero"><div class="avatar profile-avatar">${esc(initials(s.full_name))}</div><div><h2>${esc(s.full_name || "Student")}</h2><p>${esc(s.admission_number || "—")} · ${esc(cls.grade_level ? `${cls.grade_level} · ${cls.section}` : "Class not assigned")}</p></div></div><div class="profile-details">${profileItem("Email", s.email)}${profileItem("Phone", s.phone)}${profileItem("Date of birth", date(s.date_of_birth))}${profileItem("Gender", s.gender)}${profileItem("Admission date", date(s.admission_date))}${profileItem("Guardian", s.guardian_name)}${profileItem("Guardian phone", s.guardian_phone)}${profileItem("Address", s.address)}</div></div>`;
  }
  function profileItem(label, value) { return `<div class="profile-item"><span>${esc(label)}</span><strong>${esc(value ?? "—")}</strong></div>`; }
  function bindRolePortalPage(role, page, d) {
    document.querySelectorAll("[data-role-quick]").forEach(b => b.addEventListener("click", () => navigateRolePage(b.dataset.roleQuick)));
    $("#role-search")?.addEventListener("input", e => { const q = e.target.value.toLowerCase(); $("#page-content")?.querySelectorAll("tbody tr").forEach(tr => tr.hidden = !tr.textContent.toLowerCase().includes(q)); });
    if (role === "teacher" && page === "attendance") $("#teacher-attendance-form")?.addEventListener("submit", async e => { e.preventDefault(); const btn = e.currentTarget.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = "Saving…"; const fd = new FormData(e.currentTarget); const payload = { student_id: fd.get("student_id"), attendance_date: fd.get("attendance_date"), status: fd.get("status"), remarks: fd.get("remarks") || null }; try { await api("/attendance", { method: "POST", body: JSON.stringify(payload) }); toast("Attendance recorded successfully."); state.portalData = null; await loadRolePortalPage(true); } catch (err) { toast(err.message, "error"); btn.disabled = false; btn.textContent = "Save attendance"; } });
    if (role === "teacher" && page === "marks") bindTeacherMarks(d);
  }
  async function bindTeacherMarks(d) {
    const form = $("#teacher-marks-form"); if (!form) return; const examSelect = form.elements.examination_id, subjectSelect = form.elements.examination_subject_id, roster = $("#marks-roster");
    examSelect.addEventListener("change", async () => { subjectSelect.disabled = true; subjectSelect.innerHTML = '<option value="">Loading subjects…</option>'; roster.innerHTML = ""; if (!examSelect.value) { subjectSelect.innerHTML = '<option value="">Select examination first</option>'; return; } try { const result = await api(`/examination-subjects?examination_id=${encodeURIComponent(examSelect.value)}`); const list = result.examination_subjects || []; subjectSelect.innerHTML = '<option value="">Select subject</option>' + list.map(x => `<option value="${esc(x.id)}" data-max="${esc(x.maximum_marks)}" data-pass="${esc(x.passing_marks)}">${esc(x.class_subjects?.subjects?.name || "Subject")} · Max ${esc(x.maximum_marks)}</option>`).join(""); subjectSelect.disabled = !list.length; if (!list.length) subjectSelect.innerHTML = '<option value="">No accessible subjects</option>'; } catch (err) { subjectSelect.innerHTML = '<option value="">Unable to load subjects</option>'; toast(err.message, "error"); } });
    $("#load-mark-roster").addEventListener("click", async () => { const examId = examSelect.value, subjectId = subjectSelect.value; if (!examId || !subjectId) { toast("Select an examination and subject first.", "error"); return; } roster.innerHTML = '<div class="loading-state">Loading student marks…</div>'; try { const [result, existing] = await Promise.all([api(`/examination-subjects?examination_id=${encodeURIComponent(examId)}`), api(`/exam-results?examination_subject_id=${encodeURIComponent(subjectId)}`)]); const config = (result.examination_subjects || []).find(x => x.id === subjectId); const exam = (d.examinations || []).find(x => x.id === examId); const students = (d.students || []).filter(s => s.class_id === exam?.class_id); const marks = existing.exam_results || []; const max = Number(config?.maximum_marks || 100); roster.innerHTML = students.length ? `<div class="roster-head"><strong>Student mark entry</strong><span>Maximum marks: ${max} · Passing marks: ${esc(config?.passing_marks ?? "—")}</span></div><div class="table-wrap"><table><thead><tr><th>Student</th><th>Marks</th><th>Result status</th><th>Remarks</th><th>Action</th></tr></thead><tbody>${students.map(st => { const old = marks.find(m => m.student_id === st.id); return `<tr data-mark-student="${esc(st.id)}" data-mark-id="${esc(old?.id || "")}"><td><strong>${esc(st.full_name)}</strong><small>${esc(st.admission_number)}</small></td><td><input class="mark-input" type="number" min="0" max="${max}" step="0.01" value="${esc(old?.marks_obtained ?? "")}" placeholder="0–${max}" ${old ? "" : "required"}></td><td><select class="mark-status"><option value="present" ${old?.result_status === "present" ? "selected" : ""}>Present</option><option value="absent" ${old?.result_status === "absent" ? "selected" : ""}>Absent</option><option value="exempt" ${old?.result_status === "exempt" ? "selected" : ""}>Exempt</option></select></td><td><input class="mark-remarks" value="${esc(old?.remarks || "")}" placeholder="Optional"></td><td><button class="btn btn-primary btn-sm save-mark">${old ? "Update" : "Save"}</button></td></tr>`; }).join("")}</tbody></table></div>` : emptyMarkup("No students in this class", "The selected examination class has no student roster in your teaching scope."); roster.querySelectorAll(".save-mark").forEach(btn => btn.addEventListener("click", async () => { const tr = btn.closest("tr"), studentId = tr.dataset.markStudent, markId = tr.dataset.markId, marksObtained = tr.querySelector(".mark-input").value, resultStatus = tr.querySelector(".mark-status").value, remarks = tr.querySelector(".mark-remarks").value; if (marksObtained === "") { toast("Enter marks before saving.", "error"); return; } btn.disabled = true; btn.textContent = "Saving…"; const payload = { examination_subject_id: subjectId, student_id: studentId, marks_obtained: Number(marksObtained), result_status: resultStatus, remarks: remarks || null }; try { let saved; if (markId) saved = await api(`/exam-results/${encodeURIComponent(markId)}`, { method: "PUT", body: JSON.stringify({ marks_obtained: payload.marks_obtained, result_status: resultStatus, remarks: payload.remarks }) }); else saved = await api("/exam-results", { method: "POST", body: JSON.stringify(payload) }); toast("Student marks saved."); tr.dataset.markId = markId || saved.exam_result?.id || ""; btn.textContent = "Saved"; } catch (err) { toast(err.message, "error"); btn.disabled = false; btn.textContent = markId ? "Update" : "Save"; } })); } catch (err) { roster.innerHTML = `<div class="error-state">${esc(err.message)}</div>`; } });
  }
  function settingsMarkup() { return `<div class="page-heading"><div><h1>Settings</h1><p>Personalise your administration workspace.</p></div></div><div class="dashboard-grid"><div class="card"><div class="card-head"><div><h3>Appearance</h3><p>Choose the workspace theme</p></div></div><div class="card-body"><div class="quick-grid"><button class="quick-action" id="light-theme"><span class="stat-icon gold">${icon("sun")}</span><strong>Classic Noir · Light</strong><span>Ivory, cream and burgundy</span></button><button class="quick-action" id="dark-theme"><span class="stat-icon">${icon("moon")}</span><strong>Obsidian · Dark</strong><span>Charcoal, wine and gold</span></button></div></div></div><div class="card"><div class="card-head"><div><h3>System connection</h3><p>Frontend and API configuration</p></div></div><div class="card-body"><p style="font-size:11px;line-height:1.8;color:var(--muted)">API endpoint<br><strong style="color:var(--text)">${API_BASE}</strong></p><p style="font-size:11px;line-height:1.8;color:var(--muted)">The portal communicates with your existing Express backend. Your Supabase service-role key stays on the server and is never placed in this frontend.</p><button class="btn btn-secondary" id="check-api">Check backend connection</button><div id="api-status" class="field-hint" style="margin-top:10px"></div></div></div></div>`; }
  function bindSettings() { $("#light-theme")?.addEventListener("click", () => { document.documentElement.dataset.theme = "light"; localStorage.setItem(THEME_KEY, "light"); toast("Classic Noir light theme applied."); }); $("#dark-theme")?.addEventListener("click", () => { document.documentElement.dataset.theme = "dark"; localStorage.setItem(THEME_KEY, "dark"); toast("Dark theme applied."); }); $("#check-api")?.addEventListener("click", async () => { const out = $("#api-status"); out.textContent = "Checking…"; try { const r = await fetch(`${API_BASE}/health`); const d = await r.json(); out.textContent = d.message || "Backend is responding."; } catch { out.textContent = "Backend is not reachable. Start the server and try again."; } }); }
  // settings has no protected data request, so bind it after the page is rendered.
  const originalLoadPage = loadPage;
  // Rebind settings controls after navigation without changing the common API flow.
  Object.assign(icons, {
    moon: '<path d="M12 3a6.4 6.4 0 0 0 9 9 9 9 0 1 1-9-9Z"/><path d="M19 3v4M17 5h4"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    menu: '<path d="M4 6h16M4 12h11M4 18h16"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.3L3 9M3 4v5h5M4 13a8 8 0 0 0 14.3 4.3L21 15M21 20v-5h-5"/>',
    payment: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'
  });
  document.addEventListener("click", e => { if (e.target.closest('[id*="refresh"]')) getCache.clear(); }, true);
  // One search behaviour everywhere: matches visible text, every word, any order
  document.addEventListener("input", e => {
    if (!e.target.matches("#table-search, #class-subject-search, #role-search")) return;
    const words = e.target.value.toLowerCase().split(/\s+/).filter(Boolean);
    const card = e.target.closest(".card");
    const table = card?.querySelector("table") || document.querySelector("#page-content table");
    if (!table) return;
    let shown = 0;
    table.querySelectorAll("tbody tr:not(.no-match)").forEach(tr => {
      const text = Array.from(tr.cells).filter(td => !td.querySelector("button")).map(td => td.textContent).join(" ").toLowerCase();
      tr.hidden = !words.every(w => text.includes(w));
      if (!tr.hidden) shown++;
    });
    let empty = table.querySelector("tr.no-match");
    if (!empty) {
      empty = table.tBodies[0].insertRow(); empty.className = "no-match";
      const cell = empty.insertCell(); cell.colSpan = table.rows[0].cells.length;
      cell.textContent = "No matching records. Try a different name, number or status.";
    }
    empty.hidden = shown > 0;
  });
  themeInit(); render();
})();
