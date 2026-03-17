import { useEffect, useMemo, useState, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import client from "../api/client.js";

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

const CourseMaterialTypePage = () => {
  const { courseId, contentType } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [contents, setContents] = useState([]);
  const [viewedIds, setViewedIds] = useState([]);
  const [activeContentId, setActiveContentId] = useState("");
  const [videoProgress, setVideoProgress] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const videoRef = useRef(null);
  const progressUpdateInterval = useRef(null);

  const typeLabels = {
    video: "Video Content",
    document: "Documents",
    file: "Files",
    link: "Links"
  };

  useEffect(() => {
    const loadCourseLearningData = async () => {
      if (!courseId || !contentType) return;
      setLoading(true);
      try {
        const [{ data: allCourses }, { data: courseContents }] = await Promise.all([
          client.get("/courses"),
          client.get(`/content/course/${courseId}`),
        ]);
        
        const selectedCourse = allCourses.find((item) => item._id === courseId) || null;
        
        // Filter by content type
        const filteredContents = courseContents
          .filter((item) => item.type === contentType)
          .sort((a, b) => (a.title || "").localeCompare(b.title || ""));

        setCourse(selectedCourse);
        setContents(filteredContents);
        setViewedIds(filteredContents.filter((item) => item.isViewed).map((item) => item._id));
        setActiveContentId(filteredContents[0]?._id || "");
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
  }, [courseId, contentType]);

  // Load video progress when active content changes
  useEffect(() => {
    const loadVideoProgress = async () => {
      if (!activeContentId || contents.find(c => c._id === activeContentId)?.type !== "video") return;
      
      try {
        const { data } = await client.get(`/content/${activeContentId}/progress`);
        setVideoProgress(prev => ({
          ...prev,
          [activeContentId]: data
        }));
      } catch (err) {
        console.error("Failed to load video progress:", err);
      }
    };

    loadVideoProgress();
  }, [activeContentId, contents]);

  // Track video progress
  const trackVideoProgress = async (currentTime, duration) => {
    if (!activeContentId) return;
    
    try {
      const { data } = await client.put(`/content/${activeContentId}/progress`, {
        watchDuration: Math.floor(currentTime),
        totalDuration: Math.floor(duration)
      });
      
      setVideoProgress(prev => ({
        ...prev,
        [activeContentId]: data
      }));
    } catch (err) {
      console.error("Failed to update video progress:", err);
    }
  };

  // Handle video time update
  const handleVideoTimeUpdate = () => {
    if (!videoRef.current) return;
    const currentTime = videoRef.current.currentTime;
    const duration = videoRef.current.duration;
    
    if (duration && currentTime) {
      // Update progress every 5 seconds
      if (Math.floor(currentTime) % 5 === 0) {
        trackVideoProgress(currentTime, duration);
      }
    }
  };

  // Handle video ended
  const handleVideoEnded = () => {
    if (!videoRef.current) return;
    const currentTime = videoRef.current.currentTime;
    const duration = videoRef.current.duration;
    trackVideoProgress(currentTime, duration);
  };

  const markViewed = async (contentId) => {
    try {
      await client.post(`/content/${contentId}/view`);
      setViewedIds((prev) => [...new Set([...prev, contentId])]);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to mark as viewed");
    }
  };

  const filteredContents = useMemo(() => contents, [contents]);
  const hasContent = filteredContents.length > 0;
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

  const currentVideoProgress = videoProgress[activeContentId] || {};
  const watchedPercent = currentVideoProgress.watchedPercent || 0;
  const canMarkViewed = watchedPercent >= 75;

  useEffect(() => {
    if (!filteredContents.length) {
      setActiveContentId("");
      return;
    }
    if (!filteredContents.some((item) => item._id === activeContentId)) {
      setActiveContentId(filteredContents[0]._id);
    }
  }, [activeContentId, filteredContents]);

  const getBackLink = () => {
    return `/courses/${courseId}/learn`;
  };

  return (
    <div className="student-site-shell learning-page-layout">
      <section className="student-site-hero">
        <p className="student-site-eyebrow">Learning Workspace</p>
        <h2>{course?.title || "Learning Content"} - {typeLabels[contentType] || contentType}</h2>
        <p>{course ? `Teacher: ${course.assignedTeacher?.name || "Not assigned"}` : "Access your course materials"}</p>
      </section>

      <section className="student-kpi-grid">
        <article className="student-kpi-card">
          <span>Total {typeLabels[contentType] || "Materials"}</span>
          <strong>{contents.length}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Items Completed</span>
          <strong>{viewedIds.length}/{contents.length}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Current Progress</span>
          <strong>{contents.length > 0 ? Math.round((viewedIds.length / contents.length) * 100) : 0}%</strong>
        </article>
      </section>

      <div className="card student-site-card learning-page-header">
        <button type="button" className="learning-back-btn" onClick={() => navigate(getBackLink())}>
          Back to Course
        </button>
      </div>

      {loading && (
        <div className="card student-site-card">
          <p>Loading {typeLabels[contentType] || "content"}...</p>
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
          <p>No {typeLabels[contentType] || contentType} have been uploaded for this course yet.</p>
        </div>
      )}

      {!loading && !error && contents.length > 0 && (
        <div className="card student-site-card">
          <h4>{typeLabels[contentType] || "Course Materials"}</h4>
          {!hasContent ? (
            <p>No {contentType} content found for this course.</p>
          ) : (
            <div className="learning-material-panel">
              <aside className="learning-material-sidebar">
                {filteredContents.map((content) => (
                  <button
                    key={content._id}
                    type="button"
                    className={`learning-material-item ${activeContent?._id === content._id ? "learning-material-item-active" : ""}`}
                    onClick={() => setActiveContentId(content._id)}
                  >
                    <strong>{content.title}</strong>
                    <small>{viewedIds.includes(content._id) ? "✓ Completed" : "Not viewed"}</small>
                  </button>
                ))}
              </aside>
              <section className="learning-material-view">
                {activeContent && (
                  <div className="list-item workspace-card student-site-list-item material-view-card">
                    <div className="material-content-wrapper">
                      <div className="material-header">
                        <h3>{activeContent.title}</h3>
                        <span className="material-type-badge">{activeContent.type}</span>
                      </div>
                      
                      {activeContent.type === "video" && (
                        <div className="video-container">
                          <video 
                            ref={videoRef}
                            controls 
                            src={activeContentUrl}
                            onTimeUpdate={handleVideoTimeUpdate}
                            onEnded={handleVideoEnded}
                            className="learning-video"
                          />
                          <div className="video-progress-info">
                            <span>Watch Progress: {Math.round(watchedPercent)}%</span>
                            {watchedPercent > 0 && (
                              <div className="video-progress-bar">
                                <div 
                                  className="video-progress-fill" 
                                  style={{ width: `${Math.min(watchedPercent, 100)}%` }}
                                />
                              </div>
                            )}
                            {watchedPercent < 75 && (
                              <small className="video-hint">Watch at least 75% to mark as completed</small>
                            )}
                            {watchedPercent >= 75 && (
                              <small className="video-ready">✓ You can now mark this as viewed</small>
                            )}
                          </div>
                        </div>
                      )}

                      {activeContent.type !== "video" && (
                        <div className="material-actions">
                          <a href={activeContentUrl} target="_blank" rel="noreferrer" className="btn btn-primary">
                            Open {typeLabels[activeContent.type] || "Resource"}
                          </a>
                        </div>
                      )}

                      {canPreviewInFrame && (
                        <iframe
                          title={activeContent.title}
                          src={activeContentUrl}
                          className="material-preview-iframe"
                        />
                      )}

                      {activeContent.type === "document" && !canPreviewInFrame && (
                        <p className="material-preview-hint">
                          Preview is not supported for this file type. Use "Open" button to view or download.
                        </p>
                      )}
                    </div>

                    {/* Mark as Viewed Button for ALL content types */}
                    <div className="material-view-actions">
                      {activeContent.type === "video" ? (
                        <button 
                          type="button" 
                          onClick={() => markViewed(activeContent._id)}
                          disabled={!canMarkViewed && !viewedIds.includes(activeContent._id)}
                          className={viewedIds.includes(activeContent._id) ? "btn-viewed" : canMarkViewed ? "btn-ready" : "btn-disabled"}
                        >
                          {viewedIds.includes(activeContent._id) 
                            ? "✓ Viewed" 
                            : canMarkViewed 
                              ? "Mark as Viewed" 
                              : `Watch ${75 - Math.round(watchedPercent)}% more to complete`}
                        </button>
                      ) : (
                        <button 
                          type="button" 
                          onClick={() => markViewed(activeContent._id)}
                          disabled={viewedIds.includes(activeContent._id)}
                          className={viewedIds.includes(activeContent._id) ? "btn-viewed" : "btn-mark-viewed"}
                        >
                          {viewedIds.includes(activeContent._id) 
                            ? "✓ Viewed" 
                            : "Mark as Viewed"}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CourseMaterialTypePage;
