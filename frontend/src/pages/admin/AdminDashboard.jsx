import { useState, useEffect } from "react";
import { db } from "../../firebase";
import { collection, getDocs, query, where, Timestamp } from "firebase/firestore";

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    students: 0,
    teachers: 0,
    subjects: 0,
    todayAttendance: 0,
  });
  const [recentAttendance, setRecentAttendance] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const [studentsSnap, teachersSnap, subjectsSnap] = await Promise.all([
          getDocs(collection(db, "students")),
          getDocs(query(collection(db, "users"), where("role", "==", "teacher"))),
          getDocs(collection(db, "subjects")),
        ]);

        // Get today's attendance
        const today = new Date().toISOString().split("T")[0];
        const attendanceSnap = await getDocs(
          query(collection(db, "attendance"), where("date", "==", today))
        );

        setStats({
          students: studentsSnap.size,
          teachers: teachersSnap.size,
          subjects: subjectsSnap.size,
          todayAttendance: attendanceSnap.size,
        });

        // Recent attendance records
        const recent = attendanceSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .slice(0, 10);
        setRecentAttendance(recent);
      } catch (err) {
        console.error("Error fetching stats:", err);
      }
      setLoading(false);
    }
    fetchStats();
  }, []);

  const statCards = [
    { icon: "bi-people-fill", label: "Students", value: stats.students, color: "#6366f1" },
    { icon: "bi-person-badge-fill", label: "Teachers", value: stats.teachers, color: "#8b5cf6" },
    { icon: "bi-book-fill", label: "Subjects", value: stats.subjects, color: "#22d3ee" },
    { icon: "bi-check2-circle", label: "Today's Attendance", value: stats.todayAttendance, color: "#10b981" },
  ];

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: 300 }}>
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold mb-0">Dashboard</h2>
        <span className="badge bg-soft-primary">{new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</span>
      </div>

      <div className="row g-4 mb-4">
        {statCards.map((card, i) => (
          <div className="col-sm-6 col-xl-3" key={i}>
            <div className="stat-card" style={{ "--accent": card.color }}>
              <div className="stat-icon">
                <i className={`bi ${card.icon}`}></i>
              </div>
              <div className="stat-info">
                <span className="stat-value">{card.value}</span>
                <span className="stat-label">{card.label}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card glass-card">
        <div className="card-header d-flex justify-content-between align-items-center">
          <h5 className="mb-0">
            <i className="bi bi-clock-history me-2"></i>Today's Attendance Log
          </h5>
        </div>
        <div className="card-body p-0">
          {recentAttendance.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-inbox" style={{ fontSize: "2rem" }}></i>
              <p className="mt-2">No attendance records today</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-dark table-hover mb-0">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Roll No</th>
                    <th>Subject</th>
                    <th>Status</th>
                    <th>Confidence</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {recentAttendance.map((rec) => (
                    <tr key={rec.id}>
                      <td>{rec.studentName}</td>
                      <td>{rec.rollNo}</td>
                      <td>{rec.subjectName}</td>
                      <td>
                        <span className={`badge ${rec.status === "present" ? "bg-success" : "bg-danger"}`}>
                          {rec.status}
                        </span>
                      </td>
                      <td>{rec.confidence ? `${rec.confidence}%` : "—"}</td>
                      <td>{rec.timestamp?.toDate ? new Date(rec.timestamp.toDate()).toLocaleTimeString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
