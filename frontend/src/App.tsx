import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Application, Status } from "./types";

const statuses: Status[] = [
  "saved",
  "applied",
  "interviewing",
  "offer",
  "rejected",
  "withdrawn",
];

const emptyForm = {
  company: "",
  role: "",
  status: "saved" as Status,
  applied_date: "",
  link: "",
  notes: "",
};

export default function App() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const loadController = useRef<AbortController | null>(null);
  const queryRef = useRef("");
  const statusFilterRef = useRef("");

  async function load() {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    const params = new URLSearchParams();
    if (queryRef.current) params.set("q", queryRef.current);
    if (statusFilterRef.current) params.set("status", statusFilterRef.current);
    try {
      const response = await fetch(`/api/applications?${params}`, { signal: controller.signal });
      if (!response.ok) throw new Error("Could not load applications");
      const applications = await response.json();
      if (loadController.current !== controller || controller.signal.aborted) return;
      setApplications(applications);
    } finally {
      if (loadController.current === controller) {
        loadController.current = null;
      }
    }
  }

  useEffect(() => {
    load().catch((reason) => {
      if (!(reason instanceof DOMException && reason.name === "AbortError")) {
        setError(String(reason));
      }
    });
    return () => loadController.current?.abort();
  }, [query, statusFilter]);

  const counts = useMemo(
    () => applications.reduce<Record<string, number>>((totals, item) => {
      totals[item.status] = (totals[item.status] ?? 0) + 1;
      return totals;
    }, {}),
    [applications],
  );

  function edit(item: Application) {
    setEditingId(item.id);
    setForm({
      company: item.company,
      role: item.role,
      status: item.status,
      applied_date: item.applied_date ?? "",
      link: item.link ?? "",
      notes: item.notes,
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const payload = {
        ...form,
        applied_date: form.applied_date || null,
        link: form.link || null,
      };
      const response = await fetch(
        editingId ? `/api/applications/${editingId}` : "/api/applications",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!response.ok) {
        setError("Could not save: check required fields and URL format");
        return;
      }
      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save application");
    }
  }

  async function remove(id: number) {
    try {
      const response = await fetch(`/api/applications/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setError("Could not delete application");
        return;
      }
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete application");
    }
  }

  return (
    <main>
      <header>
        <div>
          <p className="eyebrow">Learning project</p>
          <h1>Job Tracker</h1>
        </div>
        <div className="summary" aria-label="Status summary">
          {statuses.map((status) => (
            <span key={status}>{status}: {counts[status] ?? 0}</span>
          ))}
        </div>
      </header>

      {error && <p className="error" role="alert">{error}</p>}

      <section className="toolbar" aria-label="Filters">
        <input
          aria-label="Search"
          placeholder="Search company or role"
          value={query}
          onChange={(event) => {
            queryRef.current = event.target.value;
            setQuery(event.target.value);
          }}
        />
        <select
          aria-label="Filter status"
          value={statusFilter}
          onChange={(event) => {
            statusFilterRef.current = event.target.value;
            setStatusFilter(event.target.value);
          }}
        >
          <option value="">All statuses</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
      </section>

      <section className="layout">
        <form onSubmit={submit}>
          <h2>{editingId ? "Edit application" : "Add application"}</h2>
          <label>Company<input required maxLength={200} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
          <label>Role<input required maxLength={200} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} /></label>
          <label>Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Status })}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          <label>Applied date<input type="date" value={form.applied_date} onChange={(e) => setForm({ ...form, applied_date: e.target.value })} /></label>
          <label>Link<input type="url" maxLength={2048} value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} /></label>
          <label>Notes<textarea maxLength={10000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          <div className="actions">
            <button type="submit">{editingId ? "Update" : "Add"}</button>
            {editingId && <button type="button" className="secondary" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel</button>}
          </div>
        </form>

        <div className="cards" aria-live="polite">
          {applications.map((item) => (
            <article key={item.id}>
              <div>
                <h3>{item.company}</h3>
                <p>{item.role}</p>
              </div>
              <span className={`badge ${item.status}`}>{item.status}</span>
              {item.applied_date && <p>Applied: {item.applied_date}</p>}
              {item.link && <a href={item.link} target="_blank" rel="noreferrer">View listing</a>}
              {item.notes && <p>{item.notes}</p>}
              <div className="actions">
                <button type="button" onClick={() => edit(item)}>Edit</button>
                <button type="button" className="danger" onClick={() => remove(item.id)}>Delete</button>
              </div>
            </article>
          ))}
          {!applications.length && <p className="empty">No applications found.</p>}
        </div>
      </section>
    </main>
  );
}
