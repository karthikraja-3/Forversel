import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import CoursesPage from "./pages/CoursesPage.jsx";
import AssessmentsPage from "./pages/AssessmentsPage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import StudentProgressPage from "./pages/StudentProgressPage.jsx";
import AdminReportsPage from "./pages/AdminReportsPage.jsx";
import StudentCourseLearningPage from "./pages/StudentCourseLearningPage.jsx";
import EnrolledCoursesPage from "./pages/EnrolledCoursesPage.jsx";
import WeeklyInsightsPage from "./pages/WeeklyInsightsPage.jsx";
import LiveAlertsPage from "./pages/LiveAlertsPage.jsx";
import CourseMaterialTypePage from "./pages/CourseMaterialTypePage.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import { useEffect } from "react";
import { setAuthToken } from "./api/client.js";
import { Toaster } from "react-hot-toast";
import PageMotion from "./components/PageMotion.jsx";

const App = () => {
  const { auth } = useAuth();

  useEffect(() => {
    setAuthToken(auth.token);
  }, [auth.token]);

  return (
    <Layout>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: { borderRadius: "10px", background: "#0b1324", color: "#fff" },
        }}
      />
      <Routes>
        <Route path="/login" element={<PageMotion><LoginPage /></PageMotion>} />
        <Route path="/register" element={<PageMotion><RegisterPage /></PageMotion>} />
        <Route
          path="/"
          element={
            <ProtectedRoute roles={["student", "teacher", "instructor"]}>
              <PageMotion><HomePage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses"
          element={
            <ProtectedRoute roles={["student", "teacher", "instructor"]}>
              <PageMotion><CoursesPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/assessments"
          element={
            <ProtectedRoute roles={["student", "teacher", "instructor"]}>
              <PageMotion><AssessmentsPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute roles={["student", "teacher", "instructor"]}>
              <PageMotion><NotificationsPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/student-progress"
          element={
            <ProtectedRoute roles={["student"]}>
              <PageMotion><StudentProgressPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/learn"
          element={
            <ProtectedRoute roles={["student"]}>
              <PageMotion><StudentCourseLearningPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/learn/:contentType"
          element={
            <ProtectedRoute roles={["student"]}>
              <PageMotion><CourseMaterialTypePage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin-reports"
          element={
            <ProtectedRoute roles={["teacher", "instructor"]}>
              <PageMotion><AdminReportsPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/enrolled-courses"
          element={
            <ProtectedRoute roles={["student"]}>
              <PageMotion><EnrolledCoursesPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/weekly-insights"
          element={
            <ProtectedRoute roles={["student"]}>
              <PageMotion><WeeklyInsightsPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route
          path="/live-alerts"
          element={
            <ProtectedRoute roles={["student"]}>
              <PageMotion><LiveAlertsPage /></PageMotion>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to={auth?.token ? "/" : "/login"} />} />
      </Routes>
    </Layout>
  );
};

export default App;
