import { useState, useEffect } from "react";
import { db } from "../../firebase";
import { collection, getDocs, query, where } from "firebase/firestore";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";

export default function TeacherDashboard() {
  const { currentUser } = useAuth();
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchSubjects() {
      try {
        const snap = await getDocs(
          query(collection(db, "subjects"), where("teacherId", "==", currentUser.uid))
        );
        setSubjects(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) { console.error(err); }
      setLoading(false);
    }
    fetchSubjects();
  }, [currentUser]);

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: 300 }}>
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  return (
    <div className="fade-in">
      <div className="mb-4">
        <h2 className="fw-bold">My Subjects</h2>
        <p className="text-muted">Select a subject to start marking attendance</p>
      </div>

      {subjects.length === 0 ? (
        <div className="card glass-card">
          <div className="card-body text-center py-5 text-muted">
            <i className="bi bi-book" style={{ fontSize: "3rem" }}></i>
            <p className="mt-3">No subjects assigned to you yet.<br />Contact your admin to assign subjects.</p>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {subjects.map(s => (
            <div className="col-md-6 col-lg-4" key={s.id}>
              <div
                className="subject-card"
                onClick={() => navigate(`/teacher/attendance/${s.id}`)}
              >
                <div className="subject-card-icon">
                  <i className="bi bi-book-half"></i>
                </div>
                <h4 className="subject-card-title">{s.name}</h4>
                <div className="subject-card-meta">
                  <span><i className="bi bi-hash me-1"></i>{s.code}</span>
                  <span><i className="bi bi-mortarboard me-1"></i>{s.class} — {s.section}</span>
                </div>
                <div className="subject-card-action">
                  <span>Mark Attendance <i className="bi bi-arrow-right"></i></span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
