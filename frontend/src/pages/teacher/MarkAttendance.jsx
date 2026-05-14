import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { db } from "../../firebase";
import {
  doc, getDoc, collection, getDocs, addDoc, deleteDoc, query, where, serverTimestamp
} from "firebase/firestore";
import { useAuth } from "../../context/AuthContext";
import Webcam from "react-webcam";
import axios from "axios";

const BACKEND = import.meta.env.VITE_BACKEND_URL || "";

export default function MarkAttendance() {
  const { subjectId } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const webcamRef = useRef(null);

  const [subject, setSubject] = useState(null);
  const [students, setStudents] = useState([]);
  const [todayRecords, setTodayRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cameraError, setCameraError] = useState(false);

  // Booth state
  const [boothState, setBoothState] = useState("ready"); // ready | capturing | identifying | success | failure
  const [identifiedStudent, setIdentifiedStudent] = useState(null);
  const [confidence, setConfidence] = useState(0);
  const [reason, setReason] = useState("");
  const [capturedImage, setCapturedImage] = useState(null);

  const today = new Date().toISOString().split("T")[0];

  useEffect(() => {
    async function loadData() {
      try {
        const subDoc = await getDoc(doc(db, "subjects", subjectId));
        if (!subDoc.exists()) { navigate("/teacher"); return; }
        const subData = { id: subDoc.id, ...subDoc.data() };
        setSubject(subData);

        const studSnap = await getDocs(
          query(collection(db, "students"),
            where("class", "==", subData.class),
            where("section", "==", subData.section))
        );
        setStudents(studSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        const attSnap = await getDocs(
          query(collection(db, "attendance"),
            where("subjectId", "==", subjectId),
            where("date", "==", today))
        );
        setTodayRecords(attSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) { console.error(err); }
      setLoading(false);
    }
    loadData();
  }, [subjectId]);

  const markedStudentIds = todayRecords.map(r => r.studentId);
  const unmarkedStudents = students.filter(s => !markedStudentIds.includes(s.id));

  async function removeAttendance(record) {
    if (!confirm(`Remove attendance for "${record.studentName}"?`)) return;
    try {
      await deleteDoc(doc(db, "attendance", record.id));
      setTodayRecords(prev => prev.filter(r => r.id !== record.id));
    } catch (err) {
      console.error(err);
      alert("Failed to remove: " + err.message);
    }
  }

  const captureAndIdentify = useCallback(async () => {
    if (!webcamRef.current || boothState !== "ready") return;

    // Capture
    setBoothState("capturing");
    const imageSrc = webcamRef.current.getScreenshot();
    if (!imageSrc) { setBoothState("ready"); return; }
    setCapturedImage(imageSrc);

    // Identify
    setBoothState("identifying");

    if (unmarkedStudents.length === 0) {
      setBoothState("failure");
      setReason("All students are already marked present!");
      setTimeout(() => { setBoothState("ready"); setCapturedImage(null); }, 3000);
      return;
    }

    try {
      const res = await axios.post(`${BACKEND}/api/groq/identify`, {
        capturedImage: imageSrc,
        students: unmarkedStudents.map(s => ({
          id: s.id,
          name: s.name,
          rollNo: s.rollNo,
          referenceImagePath: s.referenceImagePath,
        })),
      });

      if (res.data.identified && res.data.student) {
        const matched = res.data.student;
        // Find full student data
        const fullStudent = students.find(
          s => s.rollNo === matched.rollNo || s.id === matched.id
        ) || matched;

        setIdentifiedStudent(fullStudent);
        setConfidence(res.data.confidence);
        setReason(res.data.reason);
        setBoothState("success");

        // Auto-mark attendance
        await addDoc(collection(db, "attendance"), {
          studentId: fullStudent.id,
          studentName: fullStudent.name,
          rollNo: fullStudent.rollNo,
          class: fullStudent.class || subject?.class || "",
          section: fullStudent.section || subject?.section || "",
          subjectId: subject.id,
          subjectName: subject.name,
          teacherId: currentUser.uid,
          date: today,
          status: "present",
          confidence: res.data.confidence || 0,
          timestamp: serverTimestamp(),
        });

        setTodayRecords(prev => [...prev, {
          studentId: fullStudent.id,
          studentName: fullStudent.name,
          rollNo: fullStudent.rollNo,
          status: "present",
          confidence: res.data.confidence || 0,
        }]);

        // Auto-reset after 4 seconds
        setTimeout(() => {
          setBoothState("ready");
          setCapturedImage(null);
          setIdentifiedStudent(null);
        }, 4000);
      } else {
        setBoothState("failure");
        setReason(res.data.reason || "Face not recognized");
        setTimeout(() => { setBoothState("ready"); setCapturedImage(null); }, 3500);
      }
    } catch (err) {
      console.error(err);
      setBoothState("failure");
      setReason("Error: " + (err.response?.data?.error || err.message));
      setTimeout(() => { setBoothState("ready"); setCapturedImage(null); }, 3500);
    }
  }, [boothState, unmarkedStudents, students, subject, currentUser, today]);

  if (loading) {
    return <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" /></div>;
  }

  return (
    <div className="fade-in">
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="d-flex align-items-center gap-3">
          <button className="btn btn-outline-secondary btn-sm" onClick={() => navigate("/teacher")}>
            <i className="bi bi-arrow-left me-1"></i>Back
          </button>
          <div>
            <h4 className="mb-0 fw-bold">{subject?.name}</h4>
            <small className="text-muted">{subject?.class} — {subject?.section}</small>
          </div>
        </div>
        <div className="d-flex align-items-center gap-3">
          <span className="badge bg-soft-primary">{today}</span>
          <span className="badge bg-success">{todayRecords.length} / {students.length} marked</span>
        </div>
      </div>

      <div className="row g-4">
        {/* Left: Attendance Booth */}
        <div className="col-lg-8">
          <div className="booth-container">
            {/* Camera Feed / Captured Image */}
            <div className="booth-camera">
              {boothState === "ready" || boothState === "capturing" ? (
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  videoConstraints={{ facingMode: "user", width: 640, height: 480 }}
                  className="booth-video"
                  onUserMediaError={() => setCameraError(true)}
                />
              ) : (
                capturedImage && <img src={capturedImage} alt="Captured" className="booth-video" />
              )}

              {/* Overlay States */}
              {boothState === "identifying" && (
                <div className="booth-overlay identifying">
                  <div className="scanner-line"></div>
                  <div className="booth-overlay-content">
                    <div className="spinner-border text-info mb-3" style={{ width: "3rem", height: "3rem" }}></div>
                    <h4>Identifying...</h4>
                    <p className="text-muted">Matching face with registered students</p>
                  </div>
                </div>
              )}

              {boothState === "success" && identifiedStudent && (
                <div className="booth-overlay success">
                  <div className="booth-overlay-content">
                    <div className="success-check">
                      <i className="bi bi-check-lg"></i>
                    </div>
                    <h3>{identifiedStudent.name}</h3>
                    <p className="mb-1">Roll No: <strong>{identifiedStudent.rollNo}</strong></p>
                    <span className="badge bg-success fs-6">Marked Present — {confidence}% match</span>
                  </div>
                </div>
              )}

              {boothState === "failure" && (
                <div className="booth-overlay failure">
                  <div className="booth-overlay-content">
                    <div className="failure-icon">
                      <i className="bi bi-x-lg"></i>
                    </div>
                    <h3>Not Recognized</h3>
                    <p className="text-muted">{reason}</p>
                  </div>
                </div>
              )}

              {cameraError && boothState === "ready" && (
                <div className="booth-overlay">
                  <div className="booth-overlay-content">
                    <i className="bi bi-camera-video-off" style={{ fontSize: "3rem", color: "var(--danger)" }}></i>
                    <h4 className="mt-3">Camera Unavailable</h4>
                    <p className="text-muted">Please allow camera access in your browser</p>
                  </div>
                </div>
              )}
            </div>

            {/* Capture Button */}
            <div className="booth-actions">
              <button
                className={`btn-booth-capture ${boothState !== "ready" ? "disabled" : ""}`}
                onClick={captureAndIdentify}
                disabled={boothState !== "ready" || cameraError}
              >
                {boothState === "ready" ? (
                  <>
                    <i className="bi bi-camera-fill"></i>
                    <span>Capture & Identify</span>
                  </>
                ) : boothState === "identifying" ? (
                  <>
                    <span className="spinner-border spinner-border-sm"></span>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <i className="bi bi-hourglass-split"></i>
                    <span>Please wait...</span>
                  </>
                )}
              </button>
              <p className="booth-hint">
                {unmarkedStudents.length > 0
                  ? `${unmarkedStudents.length} students remaining`
                  : "All students have been marked!"}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Attendance List */}
        <div className="col-lg-4">
          <div className="card glass-card h-100">
            <div className="card-header d-flex justify-content-between align-items-center">
              <h5 className="mb-0">
                <i className="bi bi-list-check me-2"></i>Present
              </h5>
              <span className="badge bg-success">{todayRecords.length}</span>
            </div>
            <div className="card-body p-0" style={{ maxHeight: "calc(100vh - 280px)", overflowY: "auto" }}>
              {todayRecords.length === 0 ? (
                <div className="text-center py-5 text-muted">
                  <i className="bi bi-person-check" style={{ fontSize: "2rem" }}></i>
                  <p className="mt-2 small">No one marked yet.<br />Have students step up to the camera.</p>
                </div>
              ) : (
                <ul className="list-group list-group-flush">
                  {todayRecords.map((r, i) => (
                    <li key={i} className="list-group-item bg-transparent text-light d-flex justify-content-between align-items-center">
                      <div>
                        <i className="bi bi-check-circle-fill text-success me-2"></i>
                        <span className="fw-medium">{r.studentName}</span>
                        <br />
                        <small className="text-muted ms-4">{r.rollNo}</small>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-soft-primary">{r.confidence}%</span>
                        <button
                          className="btn btn-sm btn-outline-danger btn-undo"
                          onClick={() => removeAttendance(r)}
                          title="Remove attendance"
                        >
                          <i className="bi bi-x-lg"></i>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
