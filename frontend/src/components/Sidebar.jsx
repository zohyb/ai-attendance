import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Sidebar() {
  const { userRole } = useAuth();
  const location = useLocation();

  const adminLinks = [
    { to: "/admin", icon: "bi-grid-1x2-fill", label: "Dashboard", end: true },
    { to: "/admin/students", icon: "bi-people-fill", label: "Students" },
    { to: "/admin/teachers", icon: "bi-person-badge-fill", label: "Teachers" },
    { to: "/admin/subjects", icon: "bi-book-fill", label: "Subjects" },
    { to: "/admin/reports", icon: "bi-bar-chart-line-fill", label: "Reports" },
  ];

  const teacherLinks = [
    { to: "/teacher", icon: "bi-grid-1x2-fill", label: "My Subjects", end: true },
  ];

  const links = userRole === "admin" ? adminLinks : teacherLinks;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <i className="bi bi-camera-fill brand-icon"></i>
        <span className="brand-text">AI Attend</span>
      </div>
      <nav className="sidebar-nav">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "active" : ""}`
            }
          >
            <i className={`bi ${link.icon}`}></i>
            <span>{link.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        <small className="text-muted">v1.0 — Final Year Project</small>
      </div>
    </aside>
  );
}
