import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { projectId, publicAnonKey } from "../utils/supabase/info";

type Subject = "Mathematics" | "Science" | "English";
type Module = {
  id: string;
  title: string;
  subject: Subject;
  description: string;
  content: string;
  fileUrl?: string | null;
  duration: string;
  level: string;
  color: string;
};
type Learning = {
  moduleId: string;
  firstOpenedAt: string;
  lastOpenedAt: string;
  progress: number;
  bookmarked: boolean;
  completedAt?: string;
};
type AttendanceRecord = {
  id: string;
  student_id: string;
  attendance_date: string;
  status: string;
  first_seen_at: string;
  last_seen_at: string;
  last_module_id?: string | null;
};

type Session = {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  expires_in?: number;
  token_type?: string;
  user: { id: string; email: string; user_metadata?: { name?: string; role?: string } };
};

const restUrl = `https://${projectId}.supabase.co/rest/v1`;
const authUrl = `https://${projectId}.supabase.co/auth/v1`;

// Refresh an expired access token before making authenticated database requests.
async function getValidSession(currentSession: Session): Promise<Session> {
  const expiresAt = currentSession.expires_at;
  if (expiresAt && expiresAt * 1000 > Date.now() + 60_000) {
    return currentSession;
  }

  if (!currentSession.refresh_token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const response = await fetch(`${authUrl}/token?grant_type=refresh_token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: publicAnonKey,
    },
    body: JSON.stringify({ refresh_token: currentSession.refresh_token }),
  });

  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.msg || data.error_description || "Your session has expired. Please sign in again.");
  }

  const refreshedSession = data as Session;
  localStorage.setItem("g7-adaptive-learning-session", JSON.stringify(refreshedSession));
  return refreshedSession;
}
const subjectStyles: Record<Subject, { color: string; soft: string; short: string }> = {
  Mathematics: { color: "#6c5ce7", soft: "#eeeafd", short: "M" },
  Science: { color: "#14866d", soft: "#e1f4ed", short: "S" },
  English: { color: "#df6854", soft: "#fce9e5", short: "E" },
};

function Icon({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg aria-hidden="true" fill="none" height={size} viewBox="0 0 24 24" width={size}>
      {children}
    </svg>
  );
}

const icons = {
  home: <Icon><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></Icon>,
  book: <Icon><path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v17H7.5A2.5 2.5 0 0 0 5 21.5v-17Z" stroke="currentColor" strokeWidth="1.8" /><path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H20M9 7h7" stroke="currentColor" strokeWidth="1.8" /></Icon>,
  chart: <Icon><path d="M4 20V10m6 10V4m6 16v-7m4 7H2" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></Icon>,
  bookmark: <Icon><path d="M6 3h12v18l-6-4-6 4V3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /></Icon>,
  search: <Icon><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.8" /><path d="m15.5 15.5 4 4" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></Icon>,
  arrow: <Icon><path d="M5 12h14m-5-5 5 5-5 5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>,
  close: <Icon><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></Icon>,
  upload: <Icon><path d="M12 16V4m0 0L7 9m5-5 5 5M5 15v5h14v-5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>,
  check: <Icon><path d="m5 12 4 4 10-10" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></Icon>,
  logout: <Icon><path d="M10 5H5v14h5m4-4 4-3-4-3m4 3H9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></Icon>,
};

function AuthScreen({ onSession }: { onSession: (session: Session) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const body =
      mode === "signup"
        ? { email, password, data: { name: form.get("name"), role: form.get("role") } }
        : { email, password };
    try {
      const response = await fetch(
        `${authUrl}/${mode === "signup" ? "signup" : "token?grant_type=password"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: publicAnonKey },
          body: JSON.stringify(body),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.msg || data.error_description || "Unable to continue");
      if (data.access_token) {
        localStorage.setItem("g7-adaptive-learning-session", JSON.stringify(data));
        onSession(data);
      } else {
        setMessage("Account created. Check your email to confirm it, then sign in.");
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to continue");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <section className="auth-story">
        <div className="brand brand-light"><span className="brand-mark"><img src="/pup-logo.png" alt="Polytechnic University of the Philippines seal" /></span> G7 Adaptive Learning</div>
        <div className="auth-copy">
          <p className="eyebrow light">A place to keep growing</p>
          <h1>Every lesson is a step forward.</h1>
          <p>Read thoughtfully designed modules, track your progress, and make every learning day count.</p>
        </div>
        <div className="quote-card">
          <p>“Education is not preparation for life; education is life itself.”</p>
          <span>John Dewey</span>
        </div>
      </section>
      <section className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <div className="brand mobile-brand"><span className="brand-mark"><img src="/fa.png" alt="Polytechnic University of the Philippines seal" /></span> G7 Adaptive Learning</div>
          <p className="eyebrow">{mode === "login" ? "Welcome back" : "Join the classroom"}</p>
          <h2>{mode === "login" ? "Sign in to continue" : "Create your account"}</h2>
          <p className="form-intro">
            {mode === "login" ? "Your modules and progress are waiting for you." : "Start learning or share lessons with your class."}
          </p>
          {mode === "signup" && (
            <div className="field-row">
              <label className="field">Full name<input name="name" placeholder="Your name" required /></label>
              <label className="field">I am a<select name="role"><option value="student">Student</option><option value="teacher">Teacher</option></select></label>
            </div>
          )}
          <label className="field">Email address<input autoComplete="email" name="email" placeholder="you@school.edu" required type="email" /></label>
          <label className="field">Password<input autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} name="password" placeholder="At least 6 characters" required type="password" /></label>
          {error && <p className="form-error">{error}</p>}
          {message && <p className="form-success">{message}</p>}
          <button className="action-button auth-action" disabled={loading} type="submit">
            {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"} {icons.arrow}
          </button>
          <p className="auth-switch">
            {mode === "login" ? "New to G7 Adaptive Learning?" : "Already have an account?"}
            <button onClick={() => setMode(mode === "login" ? "signup" : "login")} type="button">
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </form>
      </section>
    </div>
  );
}

function App() {
  const [session, setSession] = useState<Session | null>(() => {
    try { return JSON.parse(localStorage.getItem("g7-adaptive-learning-session") || "null"); } catch { return null; }
  });
  const [modules, setModules] = useState<Module[]>([]);
  const [learning, setLearning] = useState<Learning[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [profileName, setProfileName] = useState("");
  const [activeModule, setActiveModule] = useState<Module | null>(null);
  const [section, setSection] = useState("Home");
  const [subject, setSubject] = useState<Subject | "All">("All");
  const [search, setSearch] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const userName =
    profileName ||
    session?.user.user_metadata?.name ||
    session?.user.email.split("@")[0] ||
    "Learner";
  const isTeacher = session?.user.user_metadata?.role === "teacher";

  useEffect(() => {
    if (!session) {
      setModules([]);
      setLearning([]);
      setAttendance([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadModules() {
      setLoading(true);
      setNotice("");

      try {
        const validSession = await getValidSession(session!);
        if (cancelled) return;
        if (validSession.access_token !== session!.access_token) {
          setSession(validSession);
        }

        // Prefer the student's full name stored in public.profiles.
        // Keep a fallback so the learning app still works if profile reading is restricted.
        try {
          const profileResponse = await fetch(
            `${restUrl}/profiles?select=full_name&id=eq.${session!.user.id}&limit=1`,
            {
              headers: {
                apikey: publicAnonKey,
                Authorization: `Bearer ${validSession.access_token}`,
              },
            },
          );
          const profileRows = await profileResponse.json();
          if (profileResponse.ok && profileRows?.[0]?.full_name) {
            setProfileName(profileRows[0].full_name);
          } else {
            setProfileName(session!.user.user_metadata?.name || "");
          }
        } catch (profileError) {
          console.warn("Unable to load student profile name:", profileError);
          setProfileName(session!.user.user_metadata?.name || "");
        }

        const response = await fetch(
          `${restUrl}/modules?select=id,subject_id,title,order_no,content,file_url&order=subject_id.asc,order_no.asc`,
          {
            headers: {
              apikey: publicAnonKey,
              Authorization: `Bearer ${validSession.access_token}`,
            },
          },
        );

        const rows = await response.json();
        if (!response.ok) {
          throw new Error(rows.message || rows.details || "Unable to load modules from Supabase.");
        }

        const formattedModules: Module[] = rows.map((row: {
          id: string;
          subject_id: string;
          title: string;
          content: string;
          order_no: number;
          file_url?: string | null;
        }) => {
          const subject: Subject =
            row.subject_id === "math"
              ? "Mathematics"
              : row.subject_id === "science"
                ? "Science"
                : "English";

          return {
            id: row.id,
            title: row.title,
            subject,
            description: row.content?.slice(0, 160) || "Open this lesson to start learning.",
            content: row.content || "",
            fileUrl: row.file_url || null,
            duration: "15 min",
            level: "Grade 7",
            color: "blue",
          };
        });

        if (!cancelled) {
          setModules(formattedModules);
          const saved = localStorage.getItem(`g7-learning-${session!.user.id}`);
          setLearning(saved ? JSON.parse(saved) as Learning[] : []);

          try {
            const attendanceResponse = await fetch(
              `${restUrl}/student_attendance?select=id,student_id,attendance_date,status,first_seen_at,last_seen_at,last_module_id&student_id=eq.${session!.user.id}&order=attendance_date.desc`,
              {
                headers: {
                  apikey: publicAnonKey,
                  Authorization: `Bearer ${validSession.access_token}`,
                },
              },
            );
            const attendanceRows = await attendanceResponse.json();
            if (!attendanceResponse.ok) {
              throw new Error(attendanceRows.message || "Unable to load attendance records.");
            }
            if (!cancelled) setAttendance(attendanceRows as AttendanceRecord[]);
          } catch (attendanceError) {
            console.error("Attendance loading error:", attendanceError);
            if (!cancelled) setAttendance([]);
          }
        }
      } catch (error) {
        console.error("Module loading error:", error);
        if (!cancelled) {
          const message = error instanceof Error ? error.message : "Unable to load modules.";
          if (message.toLowerCase().includes("session has expired")) {
            localStorage.removeItem("g7-adaptive-learning-session");
            setSession(null);
          } else {
            setNotice(message);
          }
          setModules([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadModules();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const learningFor = (id: string) => learning.find((item) => item.moduleId === id);
  const completed = learning.filter((item) => item.progress === 100).length;
  const averageProgress = learning.length
    ? Math.round(learning.reduce((sum, item) => sum + item.progress, 0) / learning.length)
    : 0;

  const filtered = useMemo(() => {
    let list = modules;
    if (section === "Bookmarks") list = list.filter((item) => learningFor(item.id)?.bookmarked);
    if (subject !== "All") list = list.filter((item) => item.subject === subject);
    if (search) list = list.filter((item) => `${item.title} ${item.description}`.toLowerCase().includes(search.toLowerCase()));
    return list;
  }, [modules, learning, section, subject, search]);

  function saveLearning(moduleId: string, changes: Partial<Learning>) {
    if (!session) return;

    const existing = learning.find((item) => item.moduleId === moduleId);
    const now = new Date().toISOString();
    const record: Learning = {
      moduleId,
      firstOpenedAt: existing?.firstOpenedAt || now,
      lastOpenedAt: now,
      progress: changes.progress ?? existing?.progress ?? 0,
      bookmarked: changes.bookmarked ?? existing?.bookmarked ?? false,
      ...(changes.progress === 100
        ? { completedAt: now }
        : existing?.completedAt
          ? { completedAt: existing.completedAt }
          : {}),
    };

    const updated = [
      ...learning.filter((item) => item.moduleId !== moduleId),
      record,
    ];
    setLearning(updated);
    localStorage.setItem(`g7-learning-${session.user.id}`, JSON.stringify(updated));
  }

  function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  async function recordAttendance(moduleId: string) {
    if (!session) return;

    const validSession = await getValidSession(session);
    if (validSession.access_token !== session.access_token) setSession(validSession);

    const now = new Date().toISOString();
    const attendanceDate = localDateString();
    const response = await fetch(
      `${restUrl}/student_attendance?on_conflict=student_id,attendance_date`,
      {
        method: "POST",
        headers: {
          apikey: publicAnonKey,
          Authorization: `Bearer ${validSession.access_token}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify({
          student_id: session.user.id,
          attendance_date: attendanceDate,
          status: "present",
          last_seen_at: now,
          last_module_id: moduleId,
        }),
      },
    );

    const rows = await response.json();
    if (!response.ok) {
      throw new Error(rows.message || rows.details || "Unable to save attendance.");
    }

    const savedRecord = Array.isArray(rows) ? rows[0] : rows;
    if (savedRecord) {
      setAttendance((current) => [
        savedRecord as AttendanceRecord,
        ...current.filter((item) =>
          !(item.student_id === session.user.id && item.attendance_date === attendanceDate)
        ),
      ].sort((a, b) => b.attendance_date.localeCompare(a.attendance_date)));
    }
  }

  async function openModule(module: Module) {
    setActiveModule(module);
    const record = learningFor(module.id);
    saveLearning(module.id, { progress: record?.progress ?? 10 });

    try {
      await recordAttendance(module.id);
      setNotice("Attendance saved to the database.");
    } catch (error) {
      console.error("Attendance saving error:", error);
      setNotice(error instanceof Error ? error.message : "Unable to save attendance.");
    }
    window.setTimeout(() => setNotice(""), 3500);
  }

  async function addModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get("title") || "").trim();
    const subjectName = String(form.get("subject") || "Mathematics");
    const content = String(form.get("content") || "").trim();

    const subject_id =
      subjectName === "Mathematics"
        ? "math"
        : subjectName === "Science"
          ? "science"
          : "english";

    try {
      // Determine the next order number for this subject.
      const orderResponse = await fetch(
        `${restUrl}/modules?select=order_no&subject_id=eq.${subject_id}&order=order_no.desc&limit=1`,
        {
          headers: {
            apikey: publicAnonKey,
            Authorization: `Bearer ${session.access_token}`,
          },
        },
      );

      const orderRows = await orderResponse.json();
      if (!orderResponse.ok) {
        throw new Error(orderRows.message || "Unable to determine module order.");
      }

      const nextOrder = (orderRows[0]?.order_no || 0) + 1;
      const insertResponse = await fetch(`${restUrl}/modules`, {
        method: "POST",
        headers: {
          apikey: publicAnonKey,
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          id: crypto.randomUUID(),
          subject_id,
          title,
          order_no: nextOrder,
          content,
          created_by: session.user.id,
        }),
      });

      const insertedRows = await insertResponse.json();
      if (!insertResponse.ok) {
        throw new Error(insertedRows.message || insertedRows.details || "Unable to publish module.");
      }

      const row = insertedRows[0];
      const subject: Subject =
        row.subject_id === "math"
          ? "Mathematics"
          : row.subject_id === "science"
            ? "Science"
            : "English";

      const createdModule: Module = {
        id: row.id,
        title: row.title,
        subject,
        description: row.content?.slice(0, 160) || "",
        content: row.content || "",
        duration: "15 min",
        level: "Grade 7",
        color: "blue",
      };

      setModules((current) => [...current, createdModule]);
      setUploadOpen(false);
      setNotice("Module published successfully.");
      formElement.reset();
    } catch (error) {
      console.error("Module publishing error:", error);
      setNotice(error instanceof Error ? error.message : "Module upload failed.");
    }
  }

  function logout() {
    localStorage.removeItem("g7-adaptive-learning-session");
    setProfileName("");
    setSession(null);
  }

  if (!session) return <AuthScreen onSession={setSession} />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><img src="/pup-logo.png" alt="Polytechnic University of the Philippines seal" /></span> G7 Adaptive Learning</div>
        <nav>
          {[
            ["Home", icons.home],
            ["Modules", icons.book],
            ["Attendance", icons.chart],
            ["Bookmarks", icons.bookmark],
          ].map(([label, icon]) => (
            <button className={section === label ? "active" : ""} key={label as string} onClick={() => { setSection(label as string); setSubject("All"); }}>
              {icon} {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="mini-profile">
            <span>{userName.slice(0, 2).toUpperCase()}</span>
            <div><strong>{userName}</strong><small>{isTeacher ? "Teacher" : "Student"}</small></div>
          </div>
          <button className="logout-button" onClick={logout}>{icons.logout} Sign out</button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <p className="eyebrow">{section === "Home" ? "Student dashboard" : section}</p>
            <h1>{section === "Home" ? `Good day, ${userName.split(" ")[0]}` : section}</h1>
          </div>
          <div className="top-actions">
            <label className="search-box">{icons.search}<input onChange={(e) => setSearch(e.target.value)} placeholder="Search lessons" value={search} /></label>
            {isTeacher && <button className="action-button" onClick={() => setUploadOpen(true)}>{icons.upload} New module</button>}
          </div>
        </header>

        {section === "Home" && (
          <>
            <section className="welcome-card">
              <div>
                <p className="eyebrow light">Keep your momentum</p>
                <h2>Small steps. Real progress.</h2>
                <p>You’ve opened {learning.length} lessons so far. Choose a subject and continue building your streak.</p>
                <button onClick={() => setSection("Modules")}>Explore all modules {icons.arrow}</button>
              </div>
              <div className="progress-orbit"><strong>{averageProgress}%</strong><span>overall progress</span></div>
            </section>
            <section className="stats-grid">
              <article><span className="stat-icon purple">{icons.book}</span><div><strong>{learning.length}</strong><p>Modules opened</p></div></article>
              <article><span className="stat-icon green">{icons.check}</span><div><strong>{completed}</strong><p>Lessons completed</p></div></article>
              <article><span className="stat-icon coral">{icons.chart}</span><div><strong>{learning.length ? "Active" : "Start today"}</strong><p>Attendance status</p></div></article>
            </section>
          </>
        )}

        {section === "Attendance" ? (
          <section className="content-section">
            <div className="section-heading"><div><p className="eyebrow">Database learning history</p><h2>Your attendance</h2></div><span className="attendance-pill">{attendance.length} days present</span></div>
            <div className="attendance-table">
              {attendance.length ? attendance.map((record) => {
                const module = modules.find((item) => item.id === record.last_module_id);
                return <div className="attendance-row" key={record.id}>
                  <span className="subject-mark" style={{ background: "#e1f4ed", color: "#14866d" }}>{icons.check}</span>
                  <div><strong>{userName}</strong><small>{module ? `Last lesson: ${module.title}` : "Learning session"}</small></div>
                  <time>{new Date(`${record.attendance_date}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time>
                  <span className="status-present">{icons.check} Present</span>
                </div>;
              }) : <EmptyState title="No attendance yet" text="Opening a lesson will automatically save your attendance in the database." />}
            </div>
          </section>
        ) : (
          <section className="content-section">
            <div className="section-heading">
              <div><p className="eyebrow">{section === "Bookmarks" ? "Saved for later" : "Your learning library"}</p><h2>{section === "Home" ? "Explore by subject" : section === "Bookmarks" ? "Bookmarked lessons" : "All modules"}</h2></div>
              <div className="subject-tabs">
                {(["All", "Mathematics", "Science", "English"] as const).map((item) => <button className={subject === item ? "active" : ""} key={item} onClick={() => setSubject(item)}>{item}</button>)}
              </div>
            </div>
            {loading ? <p className="loading">Preparing your classroom…</p> : (
              <div className="module-grid">
                {filtered.map((module) => {
                  const record = learningFor(module.id);
                  const style = subjectStyles[module.subject];
                  return <article className="module-card" key={module.id}>
                    <div className={`module-visual visual-${module.color}`}>
                      <span>{style.short}</span>
                      <button aria-label="Bookmark module" className={record?.bookmarked ? "bookmark active" : "bookmark"} onClick={() => saveLearning(module.id, { bookmarked: !record?.bookmarked, progress: record?.progress || 0 })}>{icons.bookmark}</button>
                    </div>
                    <div className="module-body">
                      <div className="module-meta"><span style={{ color: style.color }}>{module.subject}</span><small>{module.duration}</small></div>
                      <h3>{module.title}</h3>
                      <p>{module.description}</p>
                      {record && <div className="progress-line"><span style={{ width: `${record.progress}%`, background: style.color }} /></div>}
                      <div className="module-footer"><small>{record ? `${record.progress}% complete` : module.level}</small><button onClick={() => openModule(module)}>{record ? "Continue" : "Start lesson"} {icons.arrow}</button></div>
                    </div>
                  </article>;
                })}
                {!filtered.length && <EmptyState title="Nothing here yet" text="Try another subject or search, or bookmark a lesson to find it here." />}
              </div>
            )}
          </section>
        )}
      </main>

      {activeModule && (
        <div className="modal-layer">
          <article className="reader">
            <header><button onClick={() => setActiveModule(null)}>{icons.close}</button><div><span>{activeModule.subject}</span><h2>{activeModule.title}</h2></div><button className="complete-button" onClick={() => saveLearning(activeModule.id, { progress: 100 })}>{icons.check} Mark complete</button></header>
            <div className="reader-layout">
              <div className="lesson-content">
                <div className={`lesson-hero visual-${activeModule.color}`}><span>{subjectStyles[activeModule.subject].short}</span></div>
                <p className="lesson-intro">{activeModule.description}</p>
                {activeModule.fileUrl && (
                  <section className="lesson-pdf" style={{ margin: "24px 0", width: "100%" }}>
                    <h3 style={{ marginBottom: 12 }}>Lesson PDF</h3>
                    <iframe
                      src={activeModule.fileUrl}
                      title={`${activeModule.title} PDF`}
                      style={{ display: "block", width: "100%", height: "720px", border: "1px solid #d9dedb", borderRadius: 12, background: "white" }}
                    />
                    <p style={{ marginTop: 10 }}>
                      PDF not appearing? <a href={activeModule.fileUrl} target="_blank" rel="noreferrer">Open or download the PDF</a>.
                    </p>
                  </section>
                )}
                {activeModule.content.split("\n").filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                <div className="reflection"><strong>Pause & reflect</strong><p>How would you explain the main idea of this lesson to a classmate in your own words?</p></div>
              </div>
              <aside>
                <p className="eyebrow">Your progress</p>
                <strong className="big-progress">{learningFor(activeModule.id)?.progress || 10}%</strong>
                <div className="progress-line"><span style={{ width: `${learningFor(activeModule.id)?.progress || 10}%` }} /></div>
                <div className="reader-note">{icons.check}<div><strong>Attendance recorded</strong><p>Your visit was saved when you opened this module.</p></div></div>
                <button className="action-button" onClick={() => saveLearning(activeModule.id, { progress: Math.min(100, (learningFor(activeModule.id)?.progress || 10) + 25) })}>Save progress {icons.arrow}</button>
              </aside>
            </div>
          </article>
        </div>
      )}

      {uploadOpen && (
        <div className="modal-layer" onMouseDown={() => setUploadOpen(false)}>
          <form className="upload-modal" onMouseDown={(e) => e.stopPropagation()} onSubmit={addModule}>
            <button className="modal-close" onClick={() => setUploadOpen(false)} type="button">{icons.close}</button>
            <p className="eyebrow">Teacher tools</p><h2>Publish a new module</h2><p>Create a focused lesson your students can read from any device.</p>
            <label className="field">Module title<input name="title" placeholder="e.g. Understanding fractions" required /></label>
            <div className="field-row"><label className="field">Subject<select name="subject"><option>Mathematics</option><option>Science</option><option>English</option></select></label><label className="field">Level<select name="level"><option>Foundation</option><option>Intermediate</option><option>Advanced</option></select></label></div>
            <label className="field">Short description<textarea name="description" placeholder="What will students learn?" required rows={2} /></label>
            <label className="field">Lesson content<textarea name="content" placeholder="Write or paste the full learning module here…" required rows={7} /></label>
            <input name="duration" type="hidden" value="15 min" /><input name="color" type="hidden" value="blue" />
            <button className="action-button auth-action" type="submit">{icons.upload} Publish module</button>
          </form>
        </div>
      )}

      {notice && <div className="toast">{icons.check}{notice}</div>}
    </div>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><span>{icons.book}</span><h3>{title}</h3><p>{text}</p></div>;
}

export default App;
