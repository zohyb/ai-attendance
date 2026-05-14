import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function Navbar() {
  const { currentUser, userData, userRole, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate("/login");
    } catch (err) {
      console.error("Logout error:", err);
    }
  }

  return (
    <header className="top-navbar">
      <div className="navbar-left">
        <h1 className="page-title">
          {userRole === "admin" ? "Admin Panel" : "Teacher Panel"}
        </h1>
      </div>
      <div className="navbar-right">
        <div className="user-info">
          <div className="user-avatar">
            <i className="bi bi-person-circle"></i>
          </div>
          <div className="user-details">
            <span className="user-name">{userData?.name || "User"}</span>
            <span className="user-role">{userRole}</span>
          </div>
        </div>
        <button className="btn-logout" onClick={handleLogout} title="Logout">
          <i className="bi bi-box-arrow-right"></i>
        </button>
      </div>
    </header>
  );
}
