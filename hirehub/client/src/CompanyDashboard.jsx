import { useEffect, useState } from "react";
import { api } from "./api.js";
import { Header, StatusBadge, TYPES, useRequest } from "./shared.jsx";
import Applicants from "./Applicants.jsx";

const empty = { title: "", location: "", type: "Full-time", salary: "", description: "" };

export default function CompanyDashboard({ name, onLogout }) {
  const [jobs, setJobs] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null); // id of the job being edited
  const [openId, setOpenId] = useState(null); // job whose applicants are shown
  const { error, call } = useRequest(onLogout);

  const fetchJobs = async () => setJobs(await api("/company/jobs"));
  const run = (request) => call(async () => { await request?.(); await fetchJobs(); });
  useEffect(() => { run(); }, []);

  function reset() {
    setForm(empty);
    setEditId(null);
  }

  async function save(e) {
    e.preventDefault();
    const ok = await run(() =>
      editId ? api(`/company/jobs/${editId}`, "PUT", form) : api("/company/jobs", "POST", form)
    );
    if (ok) reset();
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const openJobs = jobs.filter((j) => j.status === "open").length;
  const total = jobs.reduce((sum, j) => sum + j.applicants, 0);
  const fresh = jobs.reduce((sum, j) => sum + j.newApplicants, 0);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <Header name={name} role="company" onLogout={onLogout} />

      <section className="rounded-2xl bg-teal-800 p-5 text-white">
        <div className="flex gap-8">
          <p><b className="block text-3xl">{openJobs}</b>Open jobs</p>
          <p><b className="block text-3xl">{total}</b>Applicants</p>
          <p><b className="block text-3xl">{fresh}</b>Not reviewed</p>
        </div>
      </section>

      <form onSubmit={save} className="card space-y-2">
        <h2 className="font-bold">{editId ? "Edit job listing" : "Post a new job"}</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <input className="input" placeholder="Job title" aria-label="Job title" value={form.title} onChange={set("title")} required />
          <input className="input" placeholder="Location" aria-label="Location" value={form.location} onChange={set("location")} />
          <select className="input" aria-label="Job type" value={form.type} onChange={set("type")}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <input className="input" placeholder="Salary (optional)" aria-label="Salary" value={form.salary} onChange={set("salary")} />
        </div>
        <textarea className="input" rows={4} placeholder="Describe the role, skills and responsibilities"
          aria-label="Description" value={form.description} onChange={set("description")} required />
        <div className="flex items-center gap-3">
          <button className="btn">{editId ? "Save changes" : "Post job"}</button>
          {editId && <button type="button" className="link" onClick={reset}>Cancel</button>}
        </div>
      </form>
      {error && <p role="alert" className="text-red-600">{error}</p>}

      <ul className="space-y-3">
        {jobs.map((j) => (
          <li key={j._id} className="card space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="break-words font-bold">{j.title}</h3>
                <p className="text-sm text-slate-500">
                  {[j.location, j.type, j.salary].filter(Boolean).join(" · ")}
                </p>
              </div>
              <StatusBadge status={j.status} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-light" onClick={() => setOpenId(openId === j._id ? null : j._id)}>
                {openId === j._id ? "Hide applicants" : `Applicants (${j.applicants})`}
              </button>
              {j.newApplicants > 0 && <span className="text-sm text-amber-700">{j.newApplicants} new</span>}
              <span className="flex-1" />
              <button className="link" onClick={() => {
                setEditId(j._id);
                setForm({ title: j.title, location: j.location, type: j.type, salary: j.salary, description: j.description });
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}>Edit</button>
              <button className="link" onClick={() => run(() => api(`/company/jobs/${j._id}`, "PUT", { status: j.status === "open" ? "closed" : "open" }))}>
                {j.status === "open" ? "Close" : "Reopen"}
              </button>
              <button className="link" onClick={() => {
                if (!window.confirm("Delete this job and all its applications?")) return;
                if (editId === j._id) reset();
                if (openId === j._id) setOpenId(null);
                run(() => api(`/company/jobs/${j._id}`, "DELETE"));
              }}>Delete</button>
            </div>
            {openId === j._id && <Applicants job={j} onChanged={fetchJobs} onLogout={onLogout} />}
          </li>
        ))}
      </ul>
      {!jobs.length && <p className="text-center text-slate-500">No jobs yet. Post your first listing above.</p>}
    </main>
  );
}
