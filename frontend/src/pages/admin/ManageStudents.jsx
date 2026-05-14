import { useState, useEffect } from "react";
import { db } from "../../firebase";
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc, doc
} from "firebase/firestore";
import axios from "axios";

const BACKEND = import.meta.env.VITE_BACKEND_URL || "";

export default function ManageStudents() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", rollNo: "", class: "", section: "" });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => { fetchStudents(); }, []);

  async function fetchStudents() {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "students"));
      setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  function openAdd() {
    setEditing(null);
    setForm({ name: "", rollNo: "", class: "", section: "" });
    setImageFile(null);
    setImagePreview(null);
    setShowModal(true);
  }

  function openEdit(student) {
    setEditing(student);
    setForm({ name: student.name, rollNo: student.rollNo, class: student.class, section: student.section });
    setImageFile(null);
    setImagePreview(student.referenceImagePath ? `${BACKEND}/reference-images/${student.referenceImagePath}` : null);
    setShowModal(true);
  }

  function handleImageChange(e) {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      let referenceImagePath = editing?.referenceImagePath || "";

      // Upload image if new file selected
      if (imageFile) {
        const formData = new FormData();
        formData.append("referenceImage", imageFile);
        formData.append("rollNo", form.rollNo);
        const res = await axios.post(`${BACKEND}/api/images/upload`, formData);
        referenceImagePath = res.data.filename;
      }

      const studentData = {
        name: form.name,
        rollNo: form.rollNo,
        class: form.class,
        section: form.section,
        referenceImagePath,
        updatedAt: new Date().toISOString(),
      };

      if (editing) {
        await updateDoc(doc(db, "students", editing.id), studentData);
      } else {
        studentData.createdAt = new Date().toISOString();
        await addDoc(collection(db, "students"), studentData);
      }

      setShowModal(false);
      fetchStudents();
    } catch (err) {
      console.error(err);
      alert("Error: " + err.message);
    }
    setSaving(false);
  }

  async function handleDelete(student) {
    if (!confirm(`Delete student "${student.name}"?`)) return;
    try {
      await deleteDoc(doc(db, "students", student.id));
      if (student.referenceImagePath) {
        try { await axios.delete(`${BACKEND}/api/images/${student.referenceImagePath}`); } catch {}
      }
      fetchStudents();
    } catch (err) { console.error(err); }
  }

  const filtered = students.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.rollNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.class.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold mb-0">Manage Students</h2>
        <button className="btn btn-primary" onClick={openAdd}>
          <i className="bi bi-plus-lg me-2"></i>Add Student
        </button>
      </div>

      <div className="card glass-card">
        <div className="card-header">
          <div className="input-group" style={{ maxWidth: 400 }}>
            <span className="input-group-text bg-transparent border-end-0">
              <i className="bi bi-search"></i>
            </span>
            <input
              type="text" className="form-control border-start-0"
              placeholder="Search by name, roll no, class..."
              value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="card-body p-0">
          {loading ? (
            <div className="text-center py-5"><div className="spinner-border text-primary" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-5 text-muted">
              <i className="bi bi-people" style={{ fontSize: "2rem" }}></i>
              <p className="mt-2">No students found</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-dark table-hover mb-0">
                <thead><tr><th>Photo</th><th>Name</th><th>Roll No</th><th>Class</th><th>Section</th><th>Actions</th></tr></thead>
                <tbody>
                  {filtered.map(s => (
                    <tr key={s.id}>
                      <td>
                        {s.referenceImagePath ? (
                          <img src={`${BACKEND}/reference-images/${s.referenceImagePath}`} alt={s.name}
                            className="student-thumb" onError={e => { e.target.src = ""; e.target.style.display = "none"; }} />
                        ) : (
                          <div className="student-thumb-placeholder"><i className="bi bi-person"></i></div>
                        )}
                      </td>
                      <td className="fw-medium">{s.name}</td>
                      <td>{s.rollNo}</td>
                      <td>{s.class}</td>
                      <td>{s.section}</td>
                      <td>
                        <button className="btn btn-sm btn-outline-info me-2" onClick={() => openEdit(s)}>
                          <i className="bi bi-pencil"></i>
                        </button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(s)}>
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

      {/* Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-header-custom">
              <h5>{editing ? "Edit Student" : "Add Student"}</h5>
              <button className="btn-close btn-close-white" onClick={() => setShowModal(false)} />
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body-custom">
                <div className="text-center mb-3">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Preview" className="image-preview" />
                  ) : (
                    <div className="image-preview-placeholder">
                      <i className="bi bi-camera" style={{ fontSize: "2rem" }}></i>
                      <small>Reference Photo</small>
                    </div>
                  )}
                  <input type="file" accept="image/*" className="form-control mt-2"
                    onChange={handleImageChange} />
                </div>
                <div className="mb-3">
                  <label className="form-label">Full Name</label>
                  <input type="text" className="form-control" required
                    value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="mb-3">
                  <label className="form-label">Roll Number</label>
                  <input type="text" className="form-control" required
                    value={form.rollNo} onChange={e => setForm({ ...form, rollNo: e.target.value })} />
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
              </div>
              <div className="modal-footer-custom">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <span className="spinner-border spinner-border-sm me-2"></span> : null}
                  {editing ? "Update" : "Add Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
