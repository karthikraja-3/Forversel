import { useEffect, useState } from "react";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import toast from "react-hot-toast";
import PanelTrianglesOverlay from "../components/PanelTrianglesOverlay.jsx";

const NotificationsPage = () => {
  const { auth } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [courses, setCourses] = useState([]);
  const [flashForm, setFlashForm] = useState({ title: "Deadline Alert", message: "", courseId: "" });
  const isStudent = auth.user.role === "student";

  const loadNotifications = async () => {
    const { data } = await client.get("/notifications/me");
    setNotifications(data);
  };

  useEffect(() => {
    loadNotifications();
    if (auth.user.role === "instructor") {
      client.get("/courses").then(({ data }) => setCourses(data));
    }
    const interval = setInterval(loadNotifications, 5000);
    return () => clearInterval(interval);
  }, [auth.user.role]);

  const generateAlerts = async () => {
    try {
      const { data } = await client.post("/notifications/generate-reminders");
      toast.success(
        `${data.created} reminders created, ${data.emailsSent} emails sent, ${data.emailsFailed} failed`
      );
      loadNotifications();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to generate reminders");
    }
  };

  const sendTestMail = async () => {
    try {
      const { data } = await client.post("/notifications/test-email");
      toast.success(`Test mail sent to ${data.to}`);
    } catch (error) {
      toast.error(error.response?.data?.reason || error.response?.data?.message || "Test mail failed");
    }
  };

  const markRead = async (id) => {
    await client.put(`/notifications/${id}/read`);
    setNotifications((prev) => prev.map((item) => (item._id === id ? { ...item, isRead: true } : item)));
  };

  const sendFlashAlert = async (e) => {
    e.preventDefault();
    if (!flashForm.message.trim()) {
      toast.error("Alert message is required");
      return;
    }
    const payload = {
      title: flashForm.title,
      message: flashForm.message.trim(),
      courseId: flashForm.courseId || undefined,
    };
    try {
      const { data } = await client.post("/notifications/flash-alert", payload);
      const smtpHint = data.smtpConfigured ? "" : " (SMTP not configured)";
      toast.success(
        `Alerted ${data.sent} students | Email: ${data.emailsSent} sent, ${data.emailsFailed} failed${smtpHint}`
      );
      setFlashForm((prev) => ({ ...prev, message: "" }));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to send flash alert");
    }
  };

  if (isStudent) {
    const unreadCount = notifications.filter((item) => !item.isRead).length;
    return (
      <div className="student-site-shell">
        <section className="student-site-hero">
          <p className="student-site-eyebrow">Alerts Center</p>
          <h2>Notifications</h2>
          <p>Stay updated with reminders, deadlines, and course announcements.</p>
        </section>

        <section className="student-kpi-grid">
          <article className="student-kpi-card">
            <span>Total Alerts</span>
            <strong>{notifications.length}</strong>
          </article>
          <article className="student-kpi-card">
            <span>Unread</span>
            <strong>{unreadCount}</strong>
          </article>
          <article className="student-kpi-card">
            <span>Read</span>
            <strong>{notifications.length - unreadCount}</strong>
          </article>
        </section>

        <section className="card student-site-card">
          <div className="student-section-head">
            <h3>All Notifications</h3>
          </div>
          <div className="list">
            {notifications.length === 0 && <p>No notifications yet.</p>}
            {notifications.map((item, index) => (
              <div key={item._id} className="list-item media-list-item student-site-list-item">
                <div className="media-thumb">
                  <img
                    src={`https://images.unsplash.com/photo-1513258496099-48168024aec0?auto=format&fit=crop&w=300&q=80&sig=${index}`}
                    alt="Notification visual"
                    loading="lazy"
                  />
                </div>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <small>Status: {item.isRead ? "Read" : "Unread"}</small>
                </div>
                <div className="form-grid">
                  <small>{new Date(item.createdAt).toLocaleString()}</small>
                  {!item.isRead && <button onClick={() => markRead(item._id)}>Mark Read</button>}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className={isStudent ? "student-dashboard-layout" : ""}>
      <div className={`card ${isStudent ? "student-panel-card" : ""}`}>
        {isStudent && <PanelTrianglesOverlay count={10} />}
        <h3>Notifications & Alerts</h3>
        {(auth.user.role === "teacher" || auth.user.role === "instructor") && (
          <div className="inline-form">
            <button onClick={generateAlerts}>Generate Deadline Reminders</button>
            <button onClick={sendTestMail}>Send Test Mail</button>
          </div>
        )}
        {auth.user.role === "instructor" && (
          <form onSubmit={sendFlashAlert} className="form-grid">
            <h4>Send Instant Student Flash Alert</h4>
            <input
              placeholder="Alert title"
              value={flashForm.title}
              onChange={(e) => setFlashForm((p) => ({ ...p, title: e.target.value }))}
            />
            <textarea
              placeholder="Type alert message"
              value={flashForm.message}
              onChange={(e) => setFlashForm((p) => ({ ...p, message: e.target.value }))}
              required
            />
            <select
              value={flashForm.courseId}
              onChange={(e) => setFlashForm((p) => ({ ...p, courseId: e.target.value }))}
            >
              <option value="">All students</option>
              {courses.map((course) => (
                <option key={course._id} value={course._id}>
                  {course.title}
                </option>
              ))}
            </select>
            <button type="submit">Send Flash Alert</button>
          </form>
        )}
        <div className="list">
          {notifications.map((item, index) => (
            <div key={item._id} className="list-item media-list-item">
              <div className="media-thumb">
                <img
                  src={`https://images.unsplash.com/photo-1513258496099-48168024aec0?auto=format&fit=crop&w=300&q=80&sig=${index}`}
                  alt="Notification visual"
                  loading="lazy"
                />
              </div>
              <div>
                <strong>{item.title}</strong>
                <p>{item.message}</p>
                <small>Status: {item.isRead ? "Read" : "Unread"}</small>
              </div>
              <div className="form-grid">
                <small>{new Date(item.createdAt).toLocaleString()}</small>
                {!item.isRead && <button onClick={() => markRead(item._id)}>Mark Read</button>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default NotificationsPage;
