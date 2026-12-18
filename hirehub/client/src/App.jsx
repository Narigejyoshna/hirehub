import { useState } from "react";
import Auth from "./Auth.jsx";
import CompanyDashboard from "./CompanyDashboard.jsx";
import SeekerDashboard from "./SeekerDashboard.jsx";

export default function App() {
  const [user, setUser] = useState(() =>
    localStorage.getItem("token") ? { name: localStorage.getItem("name"), role: localStorage.getItem("role") } : null
  );

  function login(data) {
    localStorage.setItem("token", data.token);
    localStorage.setItem("name", data.name);
    localStorage.setItem("role", data.role);
    setUser({ name: data.name, role: data.role });
  }

  function logout() {
    localStorage.clear();
    setUser(null);
  }

  if (!user) return <Auth onLogin={login} />;
  // The role decides which portal the person sees
  return user.role === "company"
    ? <CompanyDashboard name={user.name} onLogout={logout} />
    : <SeekerDashboard name={user.name} onLogout={logout} />;
}
