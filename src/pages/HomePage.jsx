import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import ChatBox from "../components/ChatBox.jsx";
import PanelTrianglesOverlay from "../components/PanelTrianglesOverlay.jsx";

const metricConfig = [
  { key: "students", label: "Students" },
  { key: "teachers", label: "Teachers" },
  { key: "instructors", label: "Instructors" },
  { key: "courses", label: "Courses" },
  { key: "contents", label: "Contents" },
  { key: "assessments", label: "Assessments" },
  { key: "submissions", label: "Submissions" },
];

const HomePage = () => {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const isStudent = auth.user?.role === "student";
  const isAdminDashboard = auth.user?.role === "instructor";
  const [summary, setSummary] = useState(null);
  const [sharedReports, setSharedReports] = useState([]);
  const [studentAlerts, setStudentAlerts] = useState([]);
  const [studentQuizOverview, setStudentQuizOverview] = useState({ total: 0, upcoming: [] });
  const [details, setDetails] = useState(null);
  const [activeMetric, setActiveMetric] = useState("students");
  const [supportStudents, setSupportStudents] = useState([]);
  const [supportStudentId, setSupportStudentId] = useState("");
  const [chatCourses, setChatCourses] = useState([]);
  const [courseChatCourseId, setCourseChatCourseId] = useState("");
  const [courseChatStudents, setCourseChatStudents] = useState([]);
  const [courseChatStudentId, setCourseChatStudentId] = useState("");

  const pageMotion = prefersReducedMotion
    ? {
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { duration: 0.2 } },
      }
    : {
        hidden: { opacity: 0, y: 12 },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.45, ease: "easeOut" },
        },
      };

  const groupMotion = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.07,
      },
    },
  };

  const itemMotion = prefersReducedMotion
    ? {
        hidden: { opacity: 0 },
        show: { opacity: 1, transition: { duration: 0.2 } },
      }
    : {
        hidden: { opacity: 0, y: 10 },
        show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" } },
      };

  useEffect(() => {
    if (!auth?.token || !auth?.user?.role) return undefined;

    let mounted = true;

    const load = async () => {
      const { data: notifications } = await client.get("/notifications/me");
      if (!mounted) return;

      if (auth.user?.role === "student") {
        const { data: assessments } = await client.get("/assessments");
        if (!mounted) return;
        const quizList = Array.isArray(assessments) ? assessments : [];
        const unreadDeadlineAlerts = notifications
          .filter((item) => item.type === "deadline" && !item.isRead)
          .slice(0, 6);
        const upcomingAssessments = quizList
          .filter((item) => item.dueDate && new Date(item.dueDate).getTime() >= Date.now())
          .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
          .slice(0, 3);
        setStudentAlerts(unreadDeadlineAlerts);
        setStudentQuizOverview({ total: quizList.length, upcoming: upcomingAssessments });
        return;
      }

      const { data: dashboard } = await client.get("/reports/dashboard");
      const { data: detailData } = await client.get("/reports/dashboard-details");
      if (!mounted) return;
      setSummary(dashboard);
      setDetails(detailData);
      if (auth.user?.role === "instructor") {
        const unreadSharedReports = notifications
          .filter((item) => item.type === "report" && !item.isRead)
          .slice(0, 8);
        setSharedReports(unreadSharedReports);
      }
    };

    load();
    const interval = setInterval(load, 5000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [auth?.token, auth.user?.role]);

  useEffect(() => {
    if (!auth?.token || auth.user?.role !== "instructor") return undefined;
    let active = true;
    const loadChatContext = async () => {
      try {
        const [{ data: students }, { data: courses }] = await Promise.all([
          client.get("/users?role=student"),
          client.get("/courses"),
        ]);
        if (!active) return;
        setSupportStudents(students || []);
        setSupportStudentId((students || [])[0]?._id || "");
        setChatCourses(courses || []);
        setCourseChatCourseId((courses || [])[0]?._id || "");
      } catch {
        if (!active) return;
        setSupportStudents([]);
        setSupportStudentId("");
        setChatCourses([]);
        setCourseChatCourseId("");
      }
    };
    loadChatContext();
    return () => {
      active = false;
    };
  }, [auth?.token, auth.user?.role]);

  useEffect(() => {
    if (!auth?.token || auth.user?.role !== "instructor" || !courseChatCourseId) {
      setCourseChatStudents([]);
      setCourseChatStudentId("");
      return;
    }
    let active = true;
    const loadCourseStudents = async () => {
      try {
        const { data } = await client.get(`/reports/course/${courseChatCourseId}`);
        if (!active) return;
        const students = (data.studentStatus || []).map((row) => row.student).filter(Boolean);
        setCourseChatStudents(students);
        setCourseChatStudentId((prev) => (students.some((item) => item._id === prev) ? prev : students[0]?._id || ""));
      } catch {
        if (!active) return;
        setCourseChatStudents([]);
        setCourseChatStudentId("");
      }
    };
    loadCourseStudents();
    return () => {
      active = false;
    };
  }, [auth?.token, auth.user?.role, courseChatCourseId]);

  const markReportAsRead = async (id) => {
    await client.put(`/notifications/${id}/read`);
    setSharedReports((prev) => prev.filter((item) => item._id !== id));
    toast.success("Report marked as read");
  };

  const upcomingQuizzes = (details?.assessments || [])
    .filter((item) => item.dueDate && new Date(item.dueDate).getTime() >= Date.now())
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
    .slice(0, 3);
  const pendingQuizReviews = (details?.submissions || []).filter((item) => item.status !== "graded").length;

  const renderMetricItem = (item) => {
    if (activeMetric === "students" || activeMetric === "teachers" || activeMetric === "instructors") {
      return `${item.name} (${item.email})`;
    }
    if (activeMetric === "courses") return `${item.title}${item.description ? ` - ${item.description}` : ""}`;
    if (activeMetric === "contents") return `${item.title} [${item.type}]`;
    if (activeMetric === "assessments") {
      return `${item.title} | Due: ${new Date(item.dueDate).toLocaleString()}`;
    }
    if (activeMetric === "submissions") {
      return `${item.student?.name || "Student"} - ${item.assessment?.title || "Assessment"} | Status: ${item.status}`;
    }
    return JSON.stringify(item);
  };

  if (isStudent) {
    return (
      <motion.div className="student-site-shell student-dashboard-panels" variants={pageMotion} initial="hidden" animate="show">
        <motion.section className="student-site-hero" variants={itemMotion}>
          <p className="student-site-eyebrow">Student Workspace</p>
          <h2>Welcome back, {auth.user?.name || "Learner"}</h2>
          <p>Manage quizzes, deadlines, and learning progress from one clean dashboard.</p>
        </motion.section>

        <motion.section className="student-kpi-grid" variants={groupMotion}>
          <motion.article className="student-kpi-card" variants={itemMotion}>
            <PanelTrianglesOverlay count={6} />
            <span>Total Quizzes</span>
            <strong>{studentQuizOverview.total}</strong>
          </motion.article>
          <motion.article className="student-kpi-card" variants={itemMotion}>
            <PanelTrianglesOverlay count={6} />
            <span>Upcoming Deadlines</span>
            <strong>{studentQuizOverview.upcoming.length}</strong>
          </motion.article>
          <motion.article className="student-kpi-card" variants={itemMotion}>
            <PanelTrianglesOverlay count={6} />
            <span>Unread Alerts</span>
            <strong>{studentAlerts.length}</strong>
          </motion.article>
        </motion.section>

        <motion.section className="student-site-grid" variants={groupMotion}>
          <motion.div className="card student-site-card" variants={itemMotion}>
            <PanelTrianglesOverlay count={10} />
            <div className="student-section-head">
              <h3>Upcoming Quizzes</h3>
              <button type="button" onClick={() => navigate("/assessments")}>View All</button>
            </div>
            <div className="list">
              {studentQuizOverview.upcoming.length === 0 && <p>No upcoming quiz deadlines.</p>}
              {studentQuizOverview.upcoming.map((quiz) => (
                <div key={quiz._id} className="list-item student-site-list-item">
                  <div>
                    <strong>{quiz.title}</strong>
                    <p>{quiz.description || "Quiz ready for submission."}</p>
                  </div>
                  <small>Due: {new Date(quiz.dueDate).toLocaleString()}</small>
                </div>
              ))}
            </div>
          </motion.div>

          <motion.div className="card student-site-card" variants={itemMotion}>
            <PanelTrianglesOverlay count={10} />
            <div className="student-section-head">
              <h3>Deadline Alerts</h3>
              <button type="button" onClick={() => navigate("/notifications")}>Open Alerts</button>
            </div>
            <div className="list">
              {studentAlerts.length === 0 && <p>No unread alerts right now.</p>}
              {studentAlerts.map((item) => (
                <div key={item._id} className="list-item student-site-list-item">
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.message}</p>
                  </div>
                  <small>{new Date(item.createdAt).toLocaleString()}</small>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.section>

        {/* Your Learning Home Panel */}
        <motion.section className="your-learning-home" variants={itemMotion}>
          <h3>Your Learning Home</h3>
          <motion.div className="learning-home-grid" variants={groupMotion}>
            <motion.button 
              type="button" 
              className="learning-home-card"
              onClick={() => navigate("/enrolled-courses")}
              variants={itemMotion}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            >
              <PanelTrianglesOverlay count={8} />
              <div className="learning-home-icon">📚</div>
              <h4>New Courses</h4>
              <p>Browse and enroll in new courses</p>
            </motion.button>
            <motion.button 
              type="button" 
              className="learning-home-card"
              onClick={() => navigate("/weekly-insights")}
              variants={itemMotion}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            >
              <PanelTrianglesOverlay count={8} />
              <div className="learning-home-icon">📊</div>
              <h4>Weekly Insights</h4>
              <p>Track your weekly learning performance</p>
            </motion.button>
            <motion.button 
              type="button" 
              className="learning-home-card"
              onClick={() => navigate("/live-alerts")}
              variants={itemMotion}
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            >
              <PanelTrianglesOverlay count={8} />
              <div className="learning-home-icon">🔔</div>
              <h4>Live Alerts</h4>
              <p>Real-time messages from your teachers</p>
            </motion.button>
          </motion.div>
        </motion.section>
      </motion.div>
    );
  }

  return (
    <div className={`grid-2 ${isAdminDashboard ? "admin-home-grid" : ""}`}>
      <div className="card hero-card">
        <div className="hero-overlay">
          <h2>{auth.user?.role?.toUpperCase()} Dashboard</h2>
          {auth.user?.role === "student" && (
            <p>Track courses, submissions, deadlines, and progress from the menu.</p>
          )}
          {(auth.user?.role === "teacher" || auth.user?.role === "instructor") && (
            <p>Monitor learning health, deadlines, and performance in one place.</p>
          )}
        </div>
      </div>

      <div className="card triangles-panel">
        <PanelTrianglesOverlay count={10} />
        <h3>Quiz Portal</h3>
        {auth.user?.role === "student" && (
          <div className="form-grid">
            <p>
              Available quizzes: <strong>{studentQuizOverview.total}</strong>
            </p>
            <div className="list">
              {studentQuizOverview.upcoming.length === 0 && <p>No upcoming quiz deadlines.</p>}
              {studentQuizOverview.upcoming.map((quiz) => (
                <div key={quiz._id} className="list-item">
                  <div>
                    <strong>{quiz.title}</strong>
                    <p>{quiz.description || "Quiz ready for submission."}</p>
                  </div>
                  <small>Due: {new Date(quiz.dueDate).toLocaleString()}</small>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => navigate("/assessments")}>Open Quiz Portal</button>
          </div>
        )}

        {auth.user?.role === "teacher" && (
          <div className="form-grid">
            <p>
              Total quizzes created: <strong>{summary?.assessments || 0}</strong>
            </p>
            <p>
              Submissions waiting for review: <strong>{pendingQuizReviews}</strong>
            </p>
            <div className="list">
              {upcomingQuizzes.length === 0 && <p>No upcoming quiz deadlines.</p>}
              {upcomingQuizzes.map((quiz) => (
                <div key={quiz._id} className="list-item">
                  <div>
                    <strong>{quiz.title}</strong>
                    <p>{quiz.description || "Quiz scheduled for learners."}</p>
                  </div>
                  <small>Due: {new Date(quiz.dueDate).toLocaleString()}</small>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => navigate("/assessments")}>Manage Quiz Portal</button>
          </div>
        )}

        {auth.user?.role === "instructor" && (
          <div className="form-grid">
            <p>
              Institution quizzes: <strong>{summary?.assessments || 0}</strong>
            </p>
            <p>
              Pending submission checks: <strong>{pendingQuizReviews}</strong>
            </p>
            <div className="list">
              {upcomingQuizzes.length === 0 && <p>No upcoming quiz deadlines.</p>}
              {upcomingQuizzes.map((quiz) => (
                <div key={quiz._id} className="list-item">
                  <div>
                    <strong>{quiz.title}</strong>
                    <p>{quiz.description || "Quiz under instructor oversight."}</p>
                  </div>
                  <small>Due: {new Date(quiz.dueDate).toLocaleString()}</small>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => navigate("/assessments")}>Open Quiz Portal</button>
          </div>
        )}
      </div>

      {(auth.user?.role === "teacher" || auth.user?.role === "instructor") && summary && (
        <div className="card snapshot-card triangles-panel">
          <PanelTrianglesOverlay count={12} />
          <h3>Live Academic Snapshot</h3>
          <div className="stats-grid snapshot-grid">
            {metricConfig.map((metric) => (
              <button
                key={metric.key}
                className={`stat metric-btn ${activeMetric === metric.key ? "metric-active" : ""}`}
                onClick={() => setActiveMetric(metric.key)}
                type="button"
              >
                <strong>{metric.label}</strong>
                <span>{summary[metric.key]}</span>
              </button>
            ))}
          </div>
          <div className="metric-list-card">
            <h4>{metricConfig.find((m) => m.key === activeMetric)?.label} List</h4>
            <div className="list">
              {(details?.[activeMetric] || []).length === 0 && <p>No data found.</p>}
              {(details?.[activeMetric] || []).map((item, index) => (
                <div key={item._id} className="list-item media-list-item">
                  <div className="media-thumb">
                    <img
                      src={`https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=320&q=80&sig=${index}`}
                      alt="Detail visual"
                      loading="lazy"
                    />
                  </div>
                  <span>{renderMetricItem(item)}</span>
                  <small>{new Date(item.createdAt || item.submittedAt || Date.now()).toLocaleString()}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {auth.user?.role === "instructor" && (
        <div className="card reports-card triangles-panel">
          <PanelTrianglesOverlay count={12} />
          <h3>Reports Shared By Teachers</h3>
          <div className="list">
            {sharedReports.length === 0 && <p>No unread shared reports right now.</p>}
            {sharedReports.map((item) => (
              <div key={item._id} className="list-item">
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <small>Status: Unread</small>
                </div>
                <div className="form-grid">
                  <small>{new Date(item.createdAt).toLocaleString()}</small>
                  <button onClick={() => markReportAsRead(item._id)}>Mark Read</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {auth.user?.role === "instructor" && (
        <div className="card instructor-chat-card triangles-panel">
          <PanelTrianglesOverlay count={10} />
          <h3>Support Chat Inbox</h3>
          <div className="inline-form">
            <select value={supportStudentId} onChange={(e) => setSupportStudentId(e.target.value)}>
              {!supportStudents.length && <option value="">No students</option>}
              {supportStudents.map((student) => (
                <option key={student._id} value={student._id}>
                  {student.name} ({student.email})
                </option>
              ))}
            </select>
          </div>
          <ChatBox
            mode="support"
            studentId={supportStudentId}
            title="Student ↔ Instructor Support Chat"
          />
        </div>
      )}

      {auth.user?.role === "instructor" && (
        <div className="card instructor-chat-card triangles-panel">
          <PanelTrianglesOverlay count={10} />
          <h3>Course Chat Monitor (Student ↔ Teacher)</h3>
          <div className="inline-form">
            <select value={courseChatCourseId} onChange={(e) => setCourseChatCourseId(e.target.value)}>
              {!chatCourses.length && <option value="">No courses</option>}
              {chatCourses.map((course) => (
                <option key={course._id} value={course._id}>
                  {course.title}
                </option>
              ))}
            </select>
            <select value={courseChatStudentId} onChange={(e) => setCourseChatStudentId(e.target.value)}>
              {!courseChatStudents.length && <option value="">No enrolled students</option>}
              {courseChatStudents.map((student) => (
                <option key={student._id} value={student._id}>
                  {student.name} ({student.email})
                </option>
              ))}
            </select>
          </div>
          <ChatBox
            mode="course"
            courseId={courseChatCourseId}
            studentId={courseChatStudentId}
            title="Monitor & Reply: Student ↔ Teacher Chat"
          />
        </div>
      )}

      {auth.user?.role === "student" && (
        <div className="card">
          <h3>Deadline Alerts</h3>
          <div className="list">
            {studentAlerts.length === 0 && <p>No unread alerts right now.</p>}
            {studentAlerts.map((item) => (
              <div key={item._id} className="list-item">
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                </div>
                <small>{new Date(item.createdAt).toLocaleString()}</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default HomePage;
