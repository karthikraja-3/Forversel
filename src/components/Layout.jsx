import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import client from "../api/client.js";
import ChatBox from "./ChatBox.jsx";
import ParticlesBackground from "./ParticlesBackground.jsx";
import lmsLogo from "../assets/lms-logo.svg";
import iconHome from "../assets/icon-home.svg";
import iconCourses from "../assets/icon-courses.svg";
import iconAssessments from "../assets/icon-assessments.svg";
import iconNotifications from "../assets/icon-notifications.svg";
import iconReports from "../assets/icon-reports.svg";
import iconStar from "../assets/icon-star.svg";
import iconRocket from "../assets/icon-rocket.svg";

const Layout = ({ children }) => {
  const { auth, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const headerRef = useRef(null);
  const navRef = useRef(null);
  const footerRef = useRef(null);
  const profileMenuRef = useRef(null);
  const profileFileRef = useRef(null);
  const isStudent = auth?.user?.role === "student";
  const hideParticles = location.pathname === "/login" || location.pathname === "/register";
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileImage, setProfileImage] = useState("");
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [profileProgress, setProfileProgress] = useState(null);

  const handleLogout = () => {
    setProfileOpen(false);
    setSupportChatOpen(false);
    logout();
    navigate("/login");
  };

  const userInitials = (auth?.user?.name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  useEffect(() => {
    if (!auth?.user?.id) {
      setProfileImage("");
      return;
    }
    const stored =
      localStorage.getItem(`lms_user_avatar_${auth.user.id}`) ||
      localStorage.getItem(`lms_student_avatar_${auth.user.id}`) ||
      "";
    setProfileImage(stored);
  }, [auth?.user?.id]);

  useEffect(() => {
    if (!auth?.token || !auth?.user?.id) return undefined;

    const key = `lms_seen_notifications_${auth.user.id}`;
    const seenIds = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
    let isMounted = true;

    const checkNotifications = async (silent = false) => {
      try {
        const { data } = await client.get("/notifications/me");
        if (!isMounted) return;

        const newOnes = data.filter((item) => !seenIds.has(item._id));
        if (!silent) {
          newOnes.slice(0, 3).forEach((item) => {
            toast(`${item.title}: ${item.message}`);
          });
        }

        data.forEach((item) => seenIds.add(item._id));
        localStorage.setItem(key, JSON.stringify(Array.from(seenIds).slice(-500)));
      } catch {
        // Ignore polling errors to avoid noisy UI
      }
    };

    checkNotifications(true);
    const interval = setInterval(() => checkNotifications(false), 5000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [auth?.token, auth?.user?.id]);

  useEffect(() => {
    if (!auth?.token || !isStudent) {
      setProfileProgress(null);
      return;
    }
    let active = true;
    const loadProgress = async () => {
      try {
        const { data } = await client.get("/reports/student/me");
        if (!active) return;
        const score = Math.max(0, Math.min(100, Number(data.averageScore || 0)));
        setProfileProgress({
          score,
          enrolled: Number(data.totalEnrolledCourses || 0),
          submissions: Number(data.totalSubmissions || 0),
        });
      } catch {
        if (active) setProfileProgress(null);
      }
    };
    loadProgress();
    return () => {
      active = false;
    };
  }, [auth?.token, isStudent]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const handleClickOutside = (event) => {
      if (!profileMenuRef.current?.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [profileOpen]);

  const openProfileProgress = () => {
    setProfileOpen(false);
    navigate("/student-progress");
  };

  const chooseProfilePhoto = () => {
    profileFileRef.current?.click();
  };

  const onProfilePhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file || !auth?.user?.id) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      localStorage.setItem(`lms_user_avatar_${auth.user.id}`, result);
      setProfileImage(result);
      setProfileOpen(false);
      toast.success("Profile picture updated");
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  return (
    <div className={`app-shell ${auth?.token && isStudent ? "student-circles-theme" : ""}`}>
      {!hideParticles && (
        <div className="app-particles-layer" aria-hidden="true">
          <ParticlesBackground className="app-particles-canvas" preset="global" />
        </div>
      )}
      <div className="app-shell-content">
      <header className="topbar" ref={headerRef}>
        <h1 className="topbar-title">
          <img src={lmsLogo} alt="LMS" className="topbar-logo" />
          <span>LMS Academic Monitoring</span>
        </h1>
        <div className="topbar-actions">
          {auth?.user && isStudent && (
            <div className="student-profile-wrap" ref={profileMenuRef}>
              <button type="button" className="student-profile-card" onClick={openProfileProgress}>
                {profileImage ? (
                  <img src={profileImage} alt="Profile" className="student-profile-avatar-image" />
                ) : (
                  <span className="student-profile-avatar">{userInitials}</span>
                )}
                <span className="student-profile-meta">
                  <strong>{auth.user.name}</strong>
                  <small>Student</small>
                </span>
                <span
                  className="student-profile-progress"
                  style={{
                    background: `conic-gradient(#0ea5e9 ${profileProgress?.score || 0}%, #e2e8f0 ${profileProgress?.score || 0}% 100%)`,
                  }}
                >
                  <span>{Math.round(profileProgress?.score || 0)}%</span>
                </span>
              </button>
              <button type="button" className="student-profile-more" onClick={() => setProfileOpen((prev) => !prev)}>
                More
              </button>
              <input
                ref={profileFileRef}
                type="file"
                accept="image/*"
                onChange={onProfilePhotoChange}
                style={{ display: "none" }}
              />
              {profileOpen && (
                <div className="student-profile-menu">
                  {profileProgress && (
                    <div className="student-profile-progress-card">
                      <div
                        className="student-profile-progress-large"
                        style={{
                          background: `conic-gradient(#2563eb ${profileProgress.score}%, #dbeafe ${profileProgress.score}% 100%)`,
                        }}
                      >
                        <span>{Math.round(profileProgress.score)}%</span>
                      </div>
                      <div>
                        <strong>My Progress</strong>
                        <small>Courses: {profileProgress.enrolled}</small>
                        <small>Submissions: {profileProgress.submissions}</small>
                      </div>
                    </div>
                  )}
                  <button type="button" onClick={() => { setProfileOpen(false); navigate("/notifications"); }}>
                    Notifications
                  </button>
                  <button type="button" onClick={() => { setProfileOpen(false); navigate("/courses"); }}>
                    Courses
                  </button>
                  <button type="button" onClick={chooseProfilePhoto}>
                    Change Profile Picture
                  </button>
                  <button type="button" onClick={() => { setProfileOpen(false); navigate("/"); }}>
                    Dashboard
                  </button>
                  <button type="button" onClick={() => { setProfileOpen(false); setSupportChatOpen(true); }}>
                    Help & Support
                  </button>
                  <button type="button" className="student-profile-logout" onClick={handleLogout}>
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}
          {auth?.user && !isStudent && (
            <div className="student-profile-wrap" ref={profileMenuRef}>
              <button type="button" className="student-profile-card" onClick={() => { setProfileOpen(false); navigate("/"); }}>
                {profileImage ? (
                  <img src={profileImage} alt="Profile" className="student-profile-avatar-image" />
                ) : (
                  <span className="student-profile-avatar">{userInitials}</span>
                )}
                <span className="student-profile-meta">
                  <strong>{auth.user.name}</strong>
                  <small>{auth.user.role}</small>
                </span>
              </button>
              <button type="button" className="student-profile-more" onClick={() => setProfileOpen((prev) => !prev)}>
                More
              </button>
              <input
                ref={profileFileRef}
                type="file"
                accept="image/*"
                onChange={onProfilePhotoChange}
                style={{ display: "none" }}
              />
              {profileOpen && (
                <div className="student-profile-menu">
                  {auth.user.role !== "teacher" && (
                    <button type="button" onClick={() => { setProfileOpen(false); navigate("/notifications"); }}>
                      Notifications
                    </button>
                  )}
                  <button type="button" onClick={() => { setProfileOpen(false); navigate("/courses"); }}>
                    Courses
                  </button>
                  {(auth.user.role === "teacher" || auth.user.role === "instructor") && (
                    <button type="button" onClick={() => { setProfileOpen(false); navigate("/admin-reports"); }}>
                      Reports
                    </button>
                  )}
                  <button type="button" onClick={chooseProfilePhoto}>
                    Change Profile Picture
                  </button>
                  <button type="button" onClick={() => { setProfileOpen(false); navigate("/"); }}>
                    Dashboard
                  </button>
                  <button type="button" className="student-profile-logout" onClick={handleLogout}>
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>
      <nav className="nav" ref={navRef}>
        <Link to="/" className="nav-link">
          <img src={iconHome} alt="" className="nav-icon-image" />
          <span>Home</span>
        </Link>
        <Link to="/courses" className="nav-link">
          <img src={iconCourses} alt="" className="nav-icon-image" />
          <span>Courses</span>
        </Link>
        <Link to="/assessments" className="nav-link">
          <img src={iconAssessments} alt="" className="nav-icon-image" />
          <span>Assessments</span>
        </Link>
        {auth?.user?.role !== "teacher" && (
          <Link to="/notifications" className="nav-link">
            <img src={iconNotifications} alt="" className="nav-icon-image" />
            <span>Notifications</span>
          </Link>
        )}
        {(auth?.user?.role === "teacher" || auth?.user?.role === "instructor") && (
          <Link to="/admin-reports" className="nav-link">
            <img src={iconReports} alt="" className="nav-icon-image" />
            <span>Reports</span>
          </Link>
        )}
      </nav>
      {auth?.token && (
        <section className="promo">
          <div className="promo-content">
            <p className="promo-eyebrow">Your learning home</p>
            <h2>Discover courses, track progress, and stay ahead.</h2>
            <p className="promo-subtitle">
              A vibrant workspace inspired by modern learning platforms. Explore new content, deadlines,
              and performance insights in one place.
            </p>
            <div className="promo-tags">
              <span>New Courses</span>
              <span>Weekly Insights</span>
              <span>Live Alerts</span>
            </div>
          </div>
          <div className="promo-media">
            <img
              src="https://images.unsplash.com/photo-1501504905252-473c47e087f8?auto=format&fit=crop&w=900&q=80"
              alt="Learning inspiration"
              loading="lazy"
            />
          </div>
        </section>
      )}
      {isStudent && supportChatOpen && (
        <div className="chat-modal-backdrop" onClick={() => setSupportChatOpen(false)}>
          <div className="chat-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="chat-modal-head">
              <h3>Help & Support Chat</h3>
              <button type="button" onClick={() => setSupportChatOpen(false)}>Close</button>
            </div>
            <ChatBox mode="support" title="Chat With Instructor Support" />
          </div>
        </div>
      )}
      <main className="main">{children}</main>
      {location.pathname !== "/login" && location.pathname !== "/register" && (
      <footer className="footer" ref={footerRef}>
        <div className="footer-brand">
          <h3>LearnSphere LMS</h3>
          <p>Build skills faster with guided courses, real-time alerts, and progress insights.</p>
        </div>
        <div className="footer-links">
          <div>
            <h4>Platform</h4>
            <Link to="/courses">Course Catalog</Link>
            {isStudent ? (
              <>
                <Link to="/student-progress">My Progress</Link>
                <Link to="/courses">About Us</Link>
              </>
            ) : (
              <>
                <Link to="/courses">About Us</Link>
              </>
            )}
          </div>
        </div>
        <div className="footer-badge">
          <span className="footer-badge-item"><img src={iconStar} alt="" className="footer-badge-icon" />Rated 4.8</span>
          <span className="footer-badge-item"><img src={iconRocket} alt="" className="footer-badge-icon" />120K Learners</span>
        </div>
      </footer>
      )}
      </div>
    </div>
  );
};

export default Layout;
