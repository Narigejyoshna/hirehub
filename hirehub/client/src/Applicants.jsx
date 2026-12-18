import { useEffect, useState } from "react";
import { api, download } from "./api.js";
import { STATUSES, fmtDate, useRequest } from "./shared.jsx";

// Applicants of one job: review, download resume, change status
export default function Applicants({ job, onChanged, onLogout }) {
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState("all");
  const { error, call } = useRequest(onLogout);

  const fetchList = async () => setList(await api(`/company/jobs/${job._id}/applicants`));
  useEffect(() => { call(fetchList); }, [job._id]);

  const setStatus = (a, status) =>
    call(async () => {
      await api(`/company/applications/${a._id}/status`, "PUT", { status });
      await fetchList();
      await onChanged(); // refresh the counts above
    });

  const visible = list.filter((a) => filter === "all" || a.status === filter);

  return (
    <div className="space-y-3 border-t border-slate-200 pt-3">
      <nav className="flex flex-wrap gap-2">
        {["all", ...STATUSES].map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={`cursor-pointer rounded-full px-3 py-0.5 text-sm capitalize ${filter === f ? "bg-slate-900 text-white" : "bg-slate-100"}`}>
            {f}
          </button>
        ))}
      </nav>
      {error && <p role="alert" className="text-red-600">{error}</p>}
      {visible.map((a) => (
        <div key={a._id} className="space-y-2 rounded-lg bg-slate-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium">{a.seeker?.name}</p>
              <a className="text-sm text-teal-700 underline" href={`mailto:${a.seeker?.email}`}>{a.seeker?.email}</a>
              <span className="text-sm text-slate-500"> · Applied {fmtDate(a.createdAt)}</span>
            </div>
            <select className="input w-auto capitalize" aria-label={`Status of ${a.seeker?.name}`}
              value={a.status} onChange={(e) => setStatus(a, e.target.value)}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          {a.coverNote && <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{a.coverNote}</p>}
          <button className="btn-light" onClick={() => call(() => download(`/applications/${a._id}/resume`, a.resume.originalName))}>
            Download resume ({a.resume?.originalName})
          </button>
        </div>
      ))}
      {!visible.length && <p className="text-center text-sm text-slate-500">No applicants here yet.</p>}
    </div>
  );
}
