import { useState, useEffect } from "react";
import { db } from "../../firebase";
import {
  collection, getDocs, deleteDoc, updateDoc, doc, query, where
} from "firebase/firestore";

export default function AttendanceReports() {
  const [records, setRecords] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    date: new Date().toISOString().split("T")[0],
    subjectId: "",
    class: "",
  });
  const [editingRecord, setEditingRecord] = useState(null);

  useEffect(() => {
    getDocs(collection(db, "subjects")).then(snap =>
      setSubjects(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    );
  }, []);

  async function fetchRecords() {
    setLoading(true);
    try {
      let q = query(collection(db, "attendance"), where("date", "==", filters.date));
      const snap = await getDocs(q);
      let data = snap.docs.map(d => ({ id: d.id, ...d.data() }));

      if (filters.subjectId) data = data.filter(r => r.subjectId === filters.subjectId);
      if (filters.class) data = data.filter(r => r.class?.toLowerCase().includes(filters.class.toLowerCase()));

      setRecords(data);
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  useEffect(() => { fetchRecords(); }, [filters.date, filters.subjectId]);

  // Toggle status (present ↔ absent)
  async function toggleStatus(record) {
    const newStatus = record.status === "present" ? "absent" : "present";
    try {
      await updateDoc(doc(db, "attendance", record.id), { status: newStatus });
      setRecords(prev =>
        prev.map(r => r.id === record.id ? { ...r, status: newStatus } : r)
      );
    } catch (err) {
      console.error(err);
      alert("Failed to update: " + err.message);
    }
  }

  // Delete attendance record
  async function deleteRecord(record) {
    if (!confirm(`Delete attendance record for "${record.studentName}"?`)) return;
    try {
      await deleteDoc(doc(db, "attendance", record.id));
      setRecords(prev => prev.filter(r => r.id !== record.id));
    } catch (err) {
      console.error(err);
      alert("Failed to delete: " + err.message);
    }
  }

  function exportCSV() {
    if (records.length === 0) return;
    const headers = ["Student Name", "Roll No", "Class", "Subject", "Status", "Confidence", "Time"];
    const rows = records.map(r => [
      r.studentName, r.rollNo, r.class || "", r.subjectName,
      r.status, r.confidence || "", r.timestamp?.toDate ? new Date(r.timestamp.toDate()).toLocaleTimeString() : ""
    ]);
    const csv = [headers, ...rows].map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance_${filters.date}.csv`;
    a.click();
  }

  const presentCount = records.filter(r => r.status === "present").length;
  const absentCount = records.filter(r => r.status === "absent").length;

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold mb-0">Attendance Reports</h2>
        <button className="btn btn-outline-info" onClick={exportCSV} disabled={records.length === 0}>
          <i className="bi bi-download me-2"></i>Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="card glass-card mb-4">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-3">
              <label className="form-label">Date</label>
              <input type="date" className="form-control"
                value={filters.date} onChange={e => setFilters({ ...filters, date: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label">Subject</label>
              <select className="form-select" value={filters.subjectId}
                onChange={e => setFilters({ ...filters, subjectId: e.target.value })}>
                <option value="">All Subjects</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label">Class</label>
              <input type="text" className="form-control" placeholder="e.g. BSCS-8"
                value={filters.class} onChange={e => setFilters({ ...filters, class: e.target.value })} />
            </div>
            <div className="col-md-3">
              <button className="btn btn-primary w-100" onClick={fetchRecords}>
                <i className="bi bi-funnel me-2"></i>Filter
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="stat-card" style={{ "--accent": "#6366f1" }}>
            <div className="stat-icon"><i className="bi bi-people-fill"></i></div>
            <div className="stat-info"><span className="stat-value">{records.length}</span><span className="stat-label">Total Records</span></div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="stat-card" style={{ "--accent": "#10b981" }}>
            <div className="stat-icon"><i className="bi bi-check-circle-fill"></i></div>
            <div className="stat-info"><span className="stat-value">{presentCount}</span><span className="stat-label">Present</span></div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="stat-card" style={{ "--accent": "#ef4444" }}>
            <div className="stat-icon"><i className="bi bi-x-circle-fill"></i></div>
            <div className="stat-info"><span className="stat-value">{absentCount}</span><span className="stat-label">Absent</span></div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card glass-card">
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
          ) : records.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-clipboard-data" style={{ fontSize: "2rem" }}></i>
              <p className="mt-2">No records found for selected filters</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-dark table-hover mb-0">
                <thead>
                  <tr>
                    <th>Student</th><th>Roll No</th><th>Subject</th>
                    <th>Status</th><th>Confidence</th><th>Time</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map(r => (
                    <tr key={r.id}>
                      <td className="fw-medium">{r.studentName}</td>
                      <td>{r.rollNo}</td>
                      <td>{r.subjectName}</td>
                      <td>
                        <span
                          className={`badge cursor-pointer ${r.status === "present" ? "bg-success" : "bg-danger"}`}
                          onClick={() => toggleStatus(r)}
                          title="Click to toggle status"
                          style={{ cursor: "pointer" }}
                        >
                          {r.status}
                          <i className="bi bi-arrow-repeat ms-1" style={{ fontSize: "0.7rem" }}></i>
                        </span>
                      </td>
                      <td>{r.confidence ? `${r.confidence}%` : "—"}</td>
                      <td>{r.timestamp?.toDate ? new Date(r.timestamp.toDate()).toLocaleTimeString() : "—"}</td>
                      <td>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => deleteRecord(r)}
                          title="Delete record"
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      </td>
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
