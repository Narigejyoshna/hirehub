import { api, download } from "./api.js";
import { fmtDate } from "./shared.jsx";

// Upload, replace, download or remove the job seeker's resume
export default function Resume({ resume, run }) {
  function upload(e) {
    const file = e.target.files[0];
    e.target.value = ""; // allows choosing the same file again
    if (!file) return;
    const data = new FormData();
    data.append("resume", file);
    run(() => api("/resume", "PUT", data));
  }

  return (
    <section className="card space-y-3">
      <h2 className="font-bold">My resume</h2>
      {resume ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3">
          <div className="min-w-0">
            <p className="break-words font-medium">{resume.originalName}</p>
            <p className="text-sm text-slate-500">Uploaded {fmtDate(resume.uploadedAt)}</p>
          </div>
          <div className="flex gap-3">
            <button className="btn-light" onClick={() => run(() => download("/resume/file", resume.originalName))}>Download</button>
            <button className="link" onClick={() => window.confirm("Remove your resume?") && run(() => api("/resume", "DELETE"))}>Remove</button>
          </div>
        </div>
      ) : (
        <p className="text-amber-700">You have not uploaded a resume yet. You need one to apply for jobs.</p>
      )}
      <label className="btn inline-block">
        {resume ? "Replace resume" : "Upload resume"}
        <input type="file" accept=".pdf,.doc,.docx" className="sr-only" onChange={upload} />
      </label>
      <p className="text-sm text-slate-500">PDF, DOC or DOCX, up to 5 MB. Each application keeps its own copy, so replacing your resume does not change past applications.</p>
    </section>
  );
}
