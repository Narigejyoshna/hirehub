import { useState } from "react";
import { api } from "./api.js";

export default function Auth({ onLogin }) {
  const [isNew, setIsNew] = useState(false); // false = login, true = register
  const [role, setRole] = useState("seeker");
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.target));
    try {
      onLogin(await api(isNew ? "/register" : "/login", "POST", { ...form, role }));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-3 rounded-2xl border-t-8 border-teal-700 bg-white p-6 shadow">
        <h1 className="text-3xl font-bold">HireHub</h1>
        <p className="text-slate-600">{isNew ? "Create your account" : "Log in to your account"}</p>
        {isNew && (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Account type">
            {[["seeker", "I'm looking for a job"], ["company", "I'm hiring"]].map(([value, label]) => (
              <button key={value} type="button" onClick={() => setRole(value)} aria-pressed={role === value}
                className={`cursor-pointer rounded-lg border px-2 py-2 text-sm ${role === value ? "border-teal-700 bg-teal-50 font-medium text-teal-800" : "border-slate-300"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
        {isNew && <input name="name" className="input" placeholder="Your name" required />}
        {isNew && role === "company" && <input name="companyName" className="input" placeholder="Company name" required />}
        <input name="email" type="email" className="input" placeholder="Email" required />
        <input name="password" type="password" className="input" placeholder="Password (6+ characters)" minLength={6} required />
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <button className="btn w-full">{isNew ? "Register" : "Log in"}</button>
        <button type="button" className="link" onClick={() => { setIsNew(!isNew); setError(""); }}>
          {isNew ? "I already have an account" : "Create a new account"}
        </button>
      </form>
    </main>
  );
}
