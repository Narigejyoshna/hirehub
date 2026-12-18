import { useEffect, useState } from "react";
import { api } from "./api.js";
import { Header, StatusBadge, TYPES, fmtDate, useRequest } from "./shared.jsx";
import Resume from "./Resume.jsx";

function JobCard({ job, hasResume, onApply }) {
  const [open, setOpen] = useState(false); // show the apply box
  const [note, setNote] = useState("");

  return (
    <li className="card space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words font-bold">{job.title}</h3>
          <p className="text-sm text-slate-500">
            {[job.companyName, job.location, job.type, job.salary].filter(Boolean).join(" · ")}
          </p>
        </div>
        {job.applied
          ? <span className="rounded-full bg-green-100 px-3 py-0.5 text-sm text-green-800">Applied</span>
          : <button className="btn" onClick={() => setOpen(!open)}>{open ? "Cancel" : "Apply"}</button>}
      </div>
      <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{job.description}</p>
      {open && !job.applied && (
        <div className="space-y-2 border-t border-slate-200 pt-3">
          {hasResume
            ? <p className="text-sm text-slate-600">Your saved resume will be sent with this application.</p>
            : <p role="alert" className="text-sm text-red-600">Upload your resume in the "My resume" tab first.</p>}
          <textarea className="input" rows={3} maxLength={2000} placeholder="Cover note (optional)"
            aria-label="Cover note" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn" disabled={!hasResume} onClick={() => onApply(job, note)}>Submit application</button>
        </div>
      )}
    </li>
  );
}

export default function SeekerDashboard({ name, onLogout }) {
  const [tab, setTab] = useState("jobs");
  const [jobs, setJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [resume, setResume] = useState(null);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const { error, call } = useRequest(onLogout);

  const fetchJobs = async (query = q, jobType = type) =>
    setJobs(await api(`/jobs?${new URLSearchParams({ q: query, type: jobType })}`));
  const refresh = async () => {
    await Promise.all([
      fetchJobs(),
      api("/my-applications").then(setApps),
      api("/resume").then(setResume),
    ]);
  };
  const run = (request) => call(async () => { await request(); await refresh(); });
  useEffect(() => { call(refresh); }, []);

  const tabs = [
    ["jobs", "Find jobs"],
    ["applications", `My applications (${apps.length})`],
    ["resume", "My resume"],
  ];

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <Header name={name} role="seeker" onLogout={onLogout} />

      <nav className="flex flex-wrap gap-2">
        {tabs.map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} aria-pressed={tab === key}
            className={`cursor-pointer rounded-full px-4 py-1 ${tab === key ? "bg-slate-900 text-white" : "bg-white"}`}>
            {label}{key === "resume" && !resume && " ⚠"}
          </button>
        ))}
      </nav>
      {error && <p role="alert" className="text-red-600">{error}</p>}

      {tab === "jobs" && (
        <>
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); call(() => fetchJobs()); }}>
            <input className="input" placeholder="Search title, company or location" aria-label="Search jobs"
              value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="input sm:w-44" aria-label="Job type" value={type}
              onChange={(e) => { setType(e.target.value); call(() => fetchJobs(q, e.target.value)); }}>
              <option value="">All types</option>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <button className="btn">Search</button>
          </form>
          <ul className="space-y-3">
            {jobs.map((j) => (
              <JobCard key={j._id} job={j} hasResume={!!resume}
                onApply={(job, coverNote) => run(() => api(`/jobs/${job._id}/apply`, "POST", { coverNote }))} />
            ))}
          </ul>
          {!jobs.length && <p className="text-center text-slate-500">No open jobs match your search.</p>}
        </>
      )}

      {tab === "applications" && (
        <>
          <ul className="space-y-2">
            {apps.map((a) => (
              <li key={a._id} className="card flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words font-medium">{a.job?.title}</p>
                  <p className="text-sm text-slate-500">
                    {[a.job?.companyName, a.job?.location].filter(Boolean).join(" · ")} · Applied {fmtDate(a.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={a.status} />
                  <button className="link" onClick={() => {
                    if (window.confirm("Withdraw this application?")) run(() => api(`/my-applications/${a._id}`, "DELETE"));
                  }}>Withdraw</button>
                </div>
              </li>
            ))}
          </ul>
          {!apps.length && <p className="text-center text-slate-500">You have not applied to any jobs yet.</p>}
        </>
      )}

      {tab === "resume" && <Resume resume={resume} run={run} />}
    </main>
  );
}
