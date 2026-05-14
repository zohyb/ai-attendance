import { useState, useEffect } from "react";
import { db, auth } from "../../firebase";
import {
  collection, getDocs, deleteDoc, doc, setDoc, query, where
} from "firebase/firestore";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

// Secondary Firebase app to create users without signing out admin
const secondaryApp = initializeApp(
  {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  },
  "secondary"
);
const secondaryAuth = getAuth(secondaryApp);

export default function ManageTeachers() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { fetchTeachers(); }, []);

  async function fetchTeachers() {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, "users"), where("role", "==", "teacher")));
      setTeachers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      // Create auth account using secondary app (doesn't affect admin's session)
      const cred = await createUserWithEmailAndPassword(secondaryAuth, form.email, form.password);
      await secondaryAuth.signOut();

      // Create user doc in Firestore
      await setDoc(doc(db, "users", cred.user.uid), {
        name: form.name,
        email: form.email,
        role: "teacher",
        createdAt: new Date().toISOString(),
      });

      setShowModal(false);
      setForm({ name: "", email: "", password: "" });
      fetchTeachers();
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  async function handleDelete(teacher) {
    if (!confirm(`Delete teacher "${teacher.name}"? This removes their Firestore record but they can still log in (Firebase Auth account persists).`)) return;
    try {
      await deleteDoc(doc(db, "users", teacher.id));
      fetchTeachers();
    } catch (err) { console.error(err); }
  }

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold mb-0">Manage Teachers</h2>
        <button className="btn btn-primary" onClick={() => { setShowModal(true); setError(""); }}>
          <i className="bi bi-plus-lg me-2"></i>Add Teacher
        </button>
      </div>

      <div className="card glass-card">
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
          ) : teachers.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-person-badge" style={{ fontSize: "2rem" }}></i>
              <p className="mt-2">No teachers registered</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-dark table-hover mb-0">
                <thead><tr><th>Name</th><th>Email</th><th>Joined</th><th>Actions</th></tr></thead>
                <tbody>
                  {teachers.map(t => (
                    <tr key={t.id}>
                      <td className="fw-medium">{t.name}</td>
                      <td>{t.email}</td>
                      <td>{t.createdAt ? new Date(t.createdAt).toLocaleDateString() : "—"}</td>
                      <td>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(t)}>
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

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-header-custom">
              <h5>Add Teacher</h5>
              <button className="btn-close btn-close-white" onClick={() => setShowModal(false)} />
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body-custom">
                {error && <div className="alert alert-danger py-2 small">{error}</div>}
                <div className="mb-3">
                  <label className="form-label">Full Name</label>
                  <input type="text" className="form-control" required
                    value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="mb-3">
                  <label className="form-label">Email</label>
                  <input type="email" className="form-control" required
                    value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
                </div>
                <div className="mb-3">
                  <label className="form-label">Password</label>
                  <input type="password" className="form-control" required minLength={6}
                    value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer-custom">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="spinner-border spinner-border-sm me-2"></span> : null}
                  Create Teacher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
