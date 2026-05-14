import { useState, useEffect } from "react";
import { db } from "../../firebase";
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where
} from "firebase/firestore";

export default function ManageSubjects() {
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", code: "", class: "", section: "", teacherId: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchData(); }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [subSnap, teachSnap] = await Promise.all([
        getDocs(collection(db, "subjects")),
        getDocs(query(collection(db, "users"), where("role", "==", "teacher"))),
      ]);
      setSubjects(subSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setTeachers(teachSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  function openAdd() {
    setEditing(null);
    setForm({ name: "", code: "", class: "", section: "", teacherId: "" });
    setShowModal(true);
  }

  function openEdit(subject) {
    setEditing(subject);
    setForm({
      name: subject.name, code: subject.code,
      class: subject.class, section: subject.section,
      teacherId: subject.teacherId || "",
    });
    setShowModal(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const teacher = teachers.find(t => t.id === form.teacherId);
      const data = {
        name: form.name, code: form.code,
        class: form.class, section: form.section,
        teacherId: form.teacherId,
        teacherName: teacher?.name || "",
        updatedAt: new Date().toISOString(),
      };
      if (editing) {
        await updateDoc(doc(db, "subjects", editing.id), data);
      } else {
        data.createdAt = new Date().toISOString();
        await addDoc(collection(db, "subjects"), data);
      }
      setShowModal(false);
      fetchData();
    } catch (err) { console.error(err); alert(err.message); }
    setSaving(false);
  }

  async function handleDelete(subject) {
    if (!confirm(`Delete subject "${subject.name}"?`)) return;
    try {
      await deleteDoc(doc(db, "subjects", subject.id));
      fetchData();
    } catch (err) { console.error(err); }
  }

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold mb-0">Manage Subjects</h2>
        <button className="btn btn-primary" onClick={openAdd}>
          <i className="bi bi-plus-lg me-2"></i>Add Subject
        </button>
      </div>

      <div className="card glass-card">
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
          ) : subjects.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-book" style={{ fontSize: "2rem" }}></i>
              <p className="mt-2">No subjects added</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-dark table-hover mb-0">
                <thead><tr><th>Subject</th><th>Code</th><th>Class</th><th>Section</th><th>Teacher</th><th>Actions</th></tr></thead>
                <tbody>
                  {subjects.map(s => (
                    <tr key={s.id}>
                      <td className="fw-medium">{s.name}</td>
                      <td><span className="badge bg-soft-primary">{s.code}</span></td>
                      <td>{s.class}</td>
                      <td>{s.section}</td>
                      <td>{s.teacherName || <span className="text-muted">Unassigned</span>}</td>
                      <td>
                        <button className="btn btn-sm btn-outline-info me-2" onClick={() => openEdit(s)}><i className="bi bi-pencil"></i></button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(s)}><i className="bi bi-trash"></i></button>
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
              <h5>{editing ? "Edit Subject" : "Add Subject"}</h5>
              <button className="btn-close btn-close-white" onClick={() => setShowModal(false)} />
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body-custom">
                <div className="mb-3">
                  <label className="form-label">Subject Name</label>
                  <input type="text" className="form-control" required placeholder="e.g. Data Structures"
                    value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="mb-3">
                  <label className="form-label">Subject Code</label>
                  <input type="text" className="form-control" required placeholder="e.g. CS-201"
                    value={form.code} onChange={e => setForm({ ...form, code: e.target.value })} />
                </div>
                <div className="row">
                  <div className="col-6 mb-3">
                    <label className="form-label">Class</label>
                    <input type="text" className="form-control" required placeholder="e.g. BSCS-8"
                      value={form.class} onChange={e => setForm({ ...form, class: e.target.value })} />
                  </div>
                  <div className="col-6 mb-3">
                    <label className="form-label">Section</label>
                    <input type="text" className="form-control" required placeholder="e.g. A"
                      value={form.section} onChange={e => setForm({ ...form, section: e.target.value })} />
                  </div>
                </div>
                <div className="mb-3">
                  <label className="form-label">Assigned Teacher</label>
                  <select className="form-select" value={form.teacherId}
                    onChange={e => setForm({ ...form, teacherId: e.target.value })}>
                    <option value="">-- Select Teacher --</option>
                    {teachers.map(t => <option key={t.id} value={t.id}>{t.name} ({t.email})</option>)}
                  </select>
                </div>
              </div>
              <div className="modal-footer-custom">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="spinner-border spinner-border-sm me-2"></span> : null}
                  {editing ? "Update" : "Add Subject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
