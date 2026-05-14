import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import Login from "./pages/Login";
import AdminDashboard from "./pages/admin/AdminDashboard";
import ManageStudents from "./pages/admin/ManageStudents";
import ManageTeachers from "./pages/admin/ManageTeachers";
import ManageSubjects from "./pages/admin/ManageSubjects";
import AttendanceReports from "./pages/admin/AttendanceReports";
import TeacherDashboard from "./pages/teacher/TeacherDashboard";
import MarkAttendance from "./pages/teacher/MarkAttendance";
import Layout from "./components/Layout";

function PrivateRoute({ children, allowedRoles }) {
  const { currentUser, userRole } = useAuth();
  if (!currentUser) return <Navigate to="/login" />;
  if (allowedRoles && !allowedRoles.includes(userRole)) {
    return <Navigate to={userRole === "admin" ? "/admin" : "/teacher"} />;
  }
  return children;
}

export default function App() {
  const { currentUser, userRole } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={
          currentUser ? (
            <Navigate to={userRole === "admin" ? "/admin" : "/teacher"} />
          ) : (
            <Login />
          )
        }
      />

      {/* Admin Routes */}
      <Route
        path="/admin"
        element={
          <PrivateRoute allowedRoles={["admin"]}>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="students" element={<ManageStudents />} />
        <Route path="teachers" element={<ManageTeachers />} />
        <Route path="subjects" element={<ManageSubjects />} />
        <Route path="reports" element={<AttendanceReports />} />
      </Route>

      {/* Teacher Routes */}
      <Route
        path="/teacher"
        element={
          <PrivateRoute allowedRoles={["teacher"]}>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<TeacherDashboard />} />
        <Route path="attendance/:subjectId" element={<MarkAttendance />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" />} />
    </Routes>
  );
}
