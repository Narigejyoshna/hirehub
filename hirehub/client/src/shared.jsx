import { useState } from "react";

export const STATUSES = ["applied", "shortlisted", "rejected", "hired"];
export const TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Remote"];
export const fmtDate = (d) => new Date(d).toLocaleDateString();

const COLORS = {
  applied: "bg-slate-200 text-slate-700",
  shortlisted: "bg-amber-100 text-amber-800",
  rejected: "bg-red-100 text-red-700",
  hired: "bg-green-100 text-green-800",
  open: "bg-green-100 text-green-800",
  closed: "bg-slate-200 text-slate-600",
};

export const StatusBadge = ({ status }) => (
  <span className={`rounded-full px-3 py-0.5 text-sm capitalize ${COLORS[status]}`}>{status}</span>
);

export function Header({ name, role, onLogout }) {
  return (
    <header className="flex items-center justify-between gap-2">
      <h1 className="text-2xl font-bold">HireHub <span className="text-base font-normal text-slate-500">· {role === "company" ? "Employer" : "Job seeker"}</span></h1>
      <div className="flex items-center gap-3">
        <span>Hi, {name}</span>
        <button className="link" onClick={onLogout}>Log out</button>
      </div>
    </header>
  );
}

// Runs a request, keeps the error message, and logs out if the token expired.
// call() returns true if the request worked.
export function useRequest(onLogout) {
  const [error, setError] = useState("");
  async function call(request) {
    try {
      await request();
      setError("");
      return true;
    } catch (err) {
      if (err.status === 401) onLogout();
      else setError(err.message);
      return false;
    }
  }
  return { error, call };
}
