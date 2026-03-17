import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import client from "../api/client.js";
import ChatBox from "../components/ChatBox.jsx";

const getApiOrigin = () => {
  const baseUrl = client.defaults.baseURL || "";
  if (!baseUrl) return window.location.origin;
  try {
    return new URL(baseUrl).origin;
  } catch {
    return window.location.origin;
  }
};

const toAbsoluteResourceUrl = (resourceUrl = "") => {
  if (!resourceUrl) return "";
  if (/^https?:\/\//i.test(resourceUrl)) return resourceUrl;
  if (resourceUrl.startsWith("/")) return `${getApiOrigin()}${resourceUrl}`;
  return `${getApiOrigin()}/${resourceUrl}`;
};

const getFileExtension = (resourceUrl = "") => {
  try {
    const parsed = new URL(resourceUrl, window.location.origin);
    const cleanPath = (parsed.pathname || "").split(".").pop() || "";
    return cleanPath.toLowerCase();
  } catch {
    return "";
  }
};

const StudentCourseLearningPage = () => {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [contents, setContents] = useState([]);
  const [viewedIds, setViewedIds] = useState([]);
  const [activeType, setActiveType] = useState("all");
  const [activeContentId, setActiveContentId] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadCourseLearningData = async () => {
      if (!courseId) return;
      setLoading(true);
      try {
        const [{ data: allCourses }, { data: courseContents }] = await Promise.all([
          client.get("/courses"),
          client.get(`/content/course/${courseId}`),
        ]);
        const selectedCourse = allCourses.find((item) => item._id === courseId) || null;
        const sortedContents = [...courseContents].sort((a, b) => (a.title || "").localeCompare(b.title || ""));

        setCourse(selectedCourse);
        setContents(sortedContents);
        setViewedIds(sortedContents.filter((item) => item.isViewed).map((item) => item._id));
        setActiveType("all");
        setActiveContentId(sortedContents[0]?._id || "");
        setError("");
      } catch (loadError) {
        setError(loadError.response?.data?.message || "Unable to load learning content");
        setCourse(null);
        setContents([]);
        setViewedIds([]);
        setActiveContentId("");
      } finally {
        setLoading(false);
      }
    };

    loadCourseLearningData();
  }, [courseId]);

  const markViewed = async (contentId) => {
    await client.post(`/content/${contentId}/view`);
    setViewedIds((prev) => [...new Set([...prev, contentId])]);
  };

  const filteredContents = useMemo(() => {
    if (activeType === "all") return contents;
    return contents.filter((item) => item.type === activeType);
  }, [activeType, contents]);

  const hasContent = useMemo(() => filteredContents.length > 0, [filteredContents]);
  const activeContent = useMemo(
    () => filteredContents.find((item) => item._id === activeContentId) || filteredContents[0] || null,
    [activeContentId, filteredContents]
  );
  const activeContentUrl = useMemo(
    () => toAbsoluteResourceUrl(activeContent?.resourceUrl || ""),
    [activeContent?.resourceUrl]
  );
  const activeContentExtension = useMemo(
    () => getFileExtension(activeContentUrl),
    [activeContentUrl]
  );
  const canPreviewInFrame = useMemo(() => {
    if (!activeContent) return false;
    if (activeContent.type === "video") return false;
    if (activeContent.type === "link") return true;
    if (activeContent.type === "document") {
      return ["pdf", "txt"].includes(activeContentExtension);
    }
    return false;
  }, [activeContent, activeContentExtension]);
  const viewedCount = useMemo(
    () => contents.filter((item) => item.type === "video" && viewedIds.includes(item._id)).length,
    [contents, viewedIds]
  );
  const totalVideos = useMemo(() => contents.filter((item) => item.type === "video").length, [contents]);

  useEffect(() => {
    if (!filteredContents.length) {
      setActiveContentId("");
      return;
    }
    if (!filteredContents.some((item) => item._id === activeContentId)) {
      setActiveContentId(filteredContents[0]._id);
    }
  }, [activeContentId, filteredContents]);

  const filterButtons = [
    { key: "all", label: "All" },
    { key: "video", label: "Videos" },
    { key: "document", label: "Documents" },
    { key: "file", label: "Files" },
    { key: "link", label: "Links" },
  ];

  // Navigate to dedicated pages for each content type
  const handleTypeNavigation = (type) => {
    if (type === "all") {
      setActiveType("all");
    } else {
      navigate(`/courses/${courseId}/learn/${type}`);
    }
  };

  return (
    <div className="student-site-shell learning-page-layout">
      <section className="student-site-hero course-learning-hero">
        <div className="hero-content">
          <p className="student-site-eyebrow">Learning Workspace</p>
          <h2>{course?.title || "Learning Content"}</h2>
          <p>{course ? `Teacher: ${course.assignedTeacher?.name || "Not assigned"}` : "Access your course materials"}</p>
        </div>
        <div className="hero-decoration"></div>
      </section>

      <section className="student-kpi-grid course-material-kpis">
        <article className="student-kpi-card">
          <span>Total Materials</span>
          <strong>{contents.length}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Videos Completed</span>
          <strong>{viewedCount}/{totalVideos}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Content Types</span>
          <strong>{contents.filter(c => c.type === "video").length} Videos • {contents.filter(c => c.type === "document").length} Docs</strong>
        </article>
      </section>

      {/* Content Type Selection Cards */}
      <section className="content-type-selection">
        <h3>Browse by Content Type</h3>
        <div className="content-type-grid">
          <button 
            type="button" 
            className="content-type-card"
            onClick={() => handleTypeNavigation("video")}
          >
            <div className="content-type-icon">🎬</div>
            <h4>Video Content</h4>
            <p>Watch educational videos</p>
            <span className="content-count">{contents.filter(c => c.type === "video").length} videos</span>
          </button>
          <button 
            type="button" 
            className="content-type-card"
            onClick={() => handleTypeNavigation("document")}
          >
            <div className="content-type-icon">📄</div>
            <h4>Documents</h4>
            <p>Read PDFs and documents</p>
            <span className="content-count">{contents.filter(c => c.type === "document").length} documents</span>
          </button>
          <button 
            type="button" 
            className="content-type-card"
            onClick={() => handleTypeNavigation("file")}
          >
            <div className="content-type-icon">📁</div>
            <h4>Files</h4>
            <p>Download additional files</p>
            <span className="content-count">{contents.filter(c => c.type === "file").length} files</span>
          </button>
          <button 
            type="button" 
            className="content-type-card"
            onClick={() => handleTypeNavigation("link")}
          >
            <div className="content-type-icon">🔗</div>
            <h4>Links</h4>
            <p>Access external resources</p>
            <span className="content-count">{contents.filter(c => c.type === "link").length} links</span>
          </button>
        </div>
      </section>

      <div className="card student-site-card learning-page-header">
        <button type="button" className="learning-back-btn" onClick={() => navigate("/courses")}>
          ← Back to Courses
        </button>
      </div>
      
      {loading && (
        <div className="card student-site-card">
          <p>Loading learning content...</p>
        </div>
      )}

      {!loading && error && (
        <div className="card student-site-card">
          <p className="error">{error}</p>
          <p>
            Please make sure you are enrolled in this course from <Link to="/courses">Courses</Link>.
          </p>
        </div>
      )}

      {!loading && !error && contents.length === 0 && (
        <div className="card student-site-card">
          <p>No content has been uploaded for this course yet.</p>
        </div>
      )}

      {!loading && !error && contents.length > 0 && (
        <div className="card student-site-card">
          <p>Select a content type above to view materials.</p>
        </div>
      )}

      {/* Full Grid Chat Section */}
      {!loading && !error && (
        <div className="card chat-full-section">
          <div className="chat-section-header">
            <h3>💬 Chat With Teacher</h3>
            <button type="button" className="chat-minimize-btn" onClick={() => setChatOpen((prev) => !prev)}>
              {chatOpen ? "Minimize" : "Expand"}
            </button>
          </div>
          {chatOpen && (
            <div className="chat-full-container">
              <ChatBox mode="course" courseId={courseId} title="Live Course Chat" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default StudentCourseLearningPage;
