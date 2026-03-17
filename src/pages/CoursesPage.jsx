import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import ChatBox from "../components/ChatBox.jsx";
import PanelTrianglesOverlay from "../components/PanelTrianglesOverlay.jsx";

const CoursesPage = () => {
  const { auth } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState({ title: "", description: "", assignedTeacher: "" });
  const [editingCourseId, setEditingCourseId] = useState("");
  const [editForm, setEditForm] = useState({ title: "", description: "", assignedTeacher: "" });
  const [contentForm, setContentForm] = useState({
    course: "",
    title: "",
    type: "video",
    resourceUrl: "",
  });
  const [contentFile, setContentFile] = useState(null);
  const [editingContentId, setEditingContentId] = useState("");
  const [editContent, setEditContent] = useState({ title: "", type: "video", resourceUrl: "" });
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [contents, setContents] = useState([]);
  const [learningError, setLearningError] = useState("");
  const [progress, setProgress] = useState(null);
  const [chatStudents, setChatStudents] = useState([]);
  const [chatStudentId, setChatStudentId] = useState("");
  const isInstructor = auth.user.role === "instructor";
  const isTeacher = auth.user.role === "teacher";
  const isStudent = auth.user.role === "student";

  const canEditCourse = (course) =>
    isInstructor || (isTeacher && course.assignedTeacher && course.assignedTeacher._id === auth.user.id);

  const loadCourses = async () => {
    const { data } = await client.get("/courses");
    setCourses(data);
    if (!selectedCourseId && data.length) setSelectedCourseId(data[0]._id);
  };

  const loadTeachers = async () => {
    if (!isInstructor) return;
    const { data } = await client.get("/users?role=teacher");
    setTeachers(data);
  };

  const loadContents = async (courseId) => {
    if (!courseId) {
      setContents([]);
      return;
    }

    try {
      const { data } = await client.get(`/content/course/${courseId}`);
      const sortedContents = [...data].sort((a, b) => {
        if (a.type === "video" && b.type === "video") {
          return (a.title || "").localeCompare(b.title || "");
        }
        return 0;
      });
      setContents(sortedContents);
      setLearningError("");
    } catch (error) {
      setLearningError(error.response?.data?.message || "Unable to load course content");
      setContents([]);
    }
  };

  const loadProgress = async (courseId) => {
    if (!courseId || isStudent) return;
    const { data } = await client.get(`/content/course/${courseId}/progress`);
    setProgress(data);
  };

  const loadChatStudents = async (courseId) => {
    if (!courseId || isStudent) {
      setChatStudents([]);
      setChatStudentId("");
      return;
    }
    try {
      const { data } = await client.get(`/reports/course/${courseId}`);
      const students = (data.studentStatus || []).map((item) => item.student).filter(Boolean);
      setChatStudents(students);
      setChatStudentId((prev) => (students.some((s) => s._id === prev) ? prev : students[0]?._id || ""));
    } catch {
      setChatStudents([]);
      setChatStudentId("");
    }
  };

  useEffect(() => {
    Promise.all([loadCourses(), loadTeachers()]);
  }, []);

  useEffect(() => {
    if (!isStudent) return;
    const supported = typeof window.CSS?.registerProperty === "function";
    document.body.classList.toggle("registerProperty-supported", supported);
    document.body.classList.toggle("registerProperty-not-supported", !supported);

    return () => {
      document.body.classList.remove("registerProperty-supported");
      document.body.classList.remove("registerProperty-not-supported");
    };
  }, [isStudent]);

  useEffect(() => {
    if (isStudent) return;
    loadContents(selectedCourseId);
    setProgress(null);
    loadChatStudents(selectedCourseId);
  }, [selectedCourseId, isStudent]);

  const createCourse = async (e) => {
    e.preventDefault();
    const payload = {
      title: form.title,
      description: form.description,
      assignedTeacher: form.assignedTeacher || null,
    };
    await client.post("/courses", payload);
    setForm({ title: "", description: "", assignedTeacher: "" });
    loadCourses();
  };

  const startEdit = (course) => {
    setEditingCourseId(course._id);
    setEditForm({
      title: course.title || "",
      description: course.description || "",
      assignedTeacher: course.assignedTeacher?._id || "",
    });
  };

  const cancelEdit = () => {
    setEditingCourseId("");
    setEditForm({ title: "", description: "", assignedTeacher: "" });
  };

  const updateCourse = async (e) => {
    e.preventDefault();
    if (!editingCourseId) return;
    await client.put(`/courses/${editingCourseId}`, editForm);
    cancelEdit();
    loadCourses();
  };

  const deleteCourse = async (courseId) => {
    if (!window.confirm("Delete this course and all related content, quizzes, and submissions?")) return;
    await client.delete(`/courses/${courseId}`);
    if (editingCourseId === courseId) cancelEdit();
    if (selectedCourseId === courseId) {
      setSelectedCourseId("");
      setContents([]);
      setProgress(null);
    }
    loadCourses();
  };

  const createContent = async (e) => {
    e.preventDefault();
    const body = new FormData();
    body.append("course", contentForm.course);
    body.append("title", contentForm.title);
    body.append("type", contentForm.type);
    if (contentForm.type === "link") {
      body.append("resourceUrl", contentForm.resourceUrl);
    } else if (contentFile) {
      body.append("contentFile", contentFile);
    }

    await client.post("/content", body, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setContentForm((prev) => ({
      ...prev,
      title: "",
      resourceUrl: "",
    }));
    setContentFile(null);
    if (selectedCourseId === contentForm.course) {
      loadContents(selectedCourseId);
    }
  };

  const enroll = async (courseId) => {
    await client.post("/courses/enroll", { courseId });
    alert("Enrolled successfully");
    if (selectedCourseId === courseId) loadContents(courseId);
  };

  const startEditContent = (content) => {
    setEditingContentId(content._id);
    setEditContent({
      title: content.title || "",
      type: content.type || "video",
      resourceUrl: content.resourceUrl || "",
    });
  };

  const cancelEditContent = () => {
    setEditingContentId("");
    setEditContent({ title: "", type: "video", resourceUrl: "" });
  };

  const saveContentEdit = async (e) => {
    e.preventDefault();
    if (!editingContentId) return;
    const { data } = await client.put(`/content/${editingContentId}`, editContent);
    setContents((prev) => prev.map((item) => (item._id === editingContentId ? { ...item, ...data } : item)));
    cancelEditContent();
  };

  const deleteContent = async (contentId) => {
    if (!window.confirm("Delete this learning content?")) return;
    await client.delete(`/content/${contentId}`);
    setContents((prev) => prev.filter((item) => item._id !== contentId));
  };

  const canManageContent = (content) => {
    if (isStudent) return false;
    const course = courses.find((c) => c._id === content.course);
    return course ? canEditCourse(course) : isInstructor || isTeacher;
  };

  const openCourseWorkspace = (courseId) => {
    if (!courseId) return;
    if (isStudent) {
      navigate(`/courses/${courseId}/learn`);
      return;
    }
    setSelectedCourseId(courseId);
  };

  const selectedCourse = courses.find((course) => course._id === selectedCourseId);

  if (isStudent) {
    return (
      <div className="student-site-shell">
        <section className="student-site-hero">
          <p className="student-site-eyebrow">Course Hub</p>
          <h2>Discover and start learning</h2>
          <p>Browse available courses, enroll instantly, and jump into learning pages.</p>
        </section>

        <section className="student-kpi-grid">
          <article className="student-kpi-card">
            <span>Available Courses</span>
            <strong>{courses.length}</strong>
          </article>
          <article className="student-kpi-card">
            <span>Ready To Learn</span>
            <strong>{courses.length > 0 ? "Yes" : "No"}</strong>
          </article>
          <article className="student-kpi-card">
            <span>Learning Route</span>
            <strong>Structured</strong>
          </article>
        </section>

        <section className="card student-site-card">
          <div className="student-section-head">
            <h3>Course Catalog</h3>
          </div>
          <div className="list course-grid-list student-course-grid">
            {courses.map((course, index) => (
              <div key={course._id} className="list-item media-list-item course-grid-item student-site-list-item">
                <div className="media-thumb">
                  <img
                    src={`https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=320&q=80&sig=${index}`}
                    alt="Course cover"
                    loading="lazy"
                  />
                </div>
                <div>
                  <strong>{course.title}</strong>
                  <p>{course.description || "Course details will be shared by your teacher."}</p>
                  <small>Teacher: {course.assignedTeacher?.name || "Not assigned"}</small>
                </div>
                <div className="inline-form">
                  <button onClick={() => enroll(course._id)} type="button">Enroll</button>
                  <button onClick={() => openCourseWorkspace(course._id)} type="button">Open Course</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className={`grid-2 ${isStudent ? "student-dashboard-layout" : ""}`}>
      <section className={`course-highlights ${isStudent ? "student-course-highlights" : "course-highlights-single"}`}>
        <div className={`card course-panel ${isStudent ? "student-panel-card student-panel-available" : ""}`}>
          {isStudent && <PanelTrianglesOverlay count={10} />}
          <h3>Available Courses</h3>
          <div className="list course-grid-list">
            {courses.map((course, index) => (
              <div key={course._id} className="list-item media-list-item course-grid-item">
                <div className="media-thumb">
                  <img
                    src={`https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=320&q=80&sig=${index}`}
                    alt="Course cover"
                    loading="lazy"
                  />
                </div>
                <div>
                  <strong>{course.title}</strong>
                  <p>{course.description}</p>
                  <small>Teacher: {course.assignedTeacher?.name || "Not assigned"}</small>
                </div>
                <div className="inline-form">
                  {isStudent && <button onClick={() => enroll(course._id)}>Enroll</button>}
                  {canEditCourse(course) && <button onClick={() => startEdit(course)}>Edit</button>}
                  {isInstructor && <button onClick={() => deleteCourse(course._id)}>Delete</button>}
                  <button onClick={() => openCourseWorkspace(course._id)}>{isStudent ? "Learn" : "Open"}</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      {isInstructor && (
        <div className="card">
          <h3>Create Course (Instructor)</h3>
          <form onSubmit={createCourse} className="form-grid">
            <input
              placeholder="Course title"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              required
            />
            <textarea
              placeholder="Course description"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
            <select
              value={form.assignedTeacher}
              onChange={(e) => setForm((p) => ({ ...p, assignedTeacher: e.target.value }))}
            >
              <option value="">Assign Teacher (optional)</option>
              {teachers.map((teacher) => (
                <option key={teacher._id} value={teacher._id}>
                  {teacher.name} ({teacher.email})
                </option>
              ))}
            </select>
            <button type="submit">Create Course</button>
          </form>
        </div>
      )}

      {(isInstructor || isTeacher) && (
        <div className="card">
          <h3>Edit Course</h3>
          {!editingCourseId ? (
            <p>Select a course from the list and click Edit.</p>
          ) : (
            <form onSubmit={updateCourse} className="form-grid">
              <input
                placeholder="Course title"
                value={editForm.title}
                onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
              <textarea
                placeholder="Course description"
                value={editForm.description}
                onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
              />
              {isInstructor && (
                <select
                  value={editForm.assignedTeacher}
                  onChange={(e) => setEditForm((p) => ({ ...p, assignedTeacher: e.target.value }))}
                >
                  <option value="">Assign Teacher (optional)</option>
                  {teachers.map((teacher) => (
                    <option key={teacher._id} value={teacher._id}>
                      {teacher.name} ({teacher.email})
                    </option>
                  ))}
                </select>
              )}
              <button type="submit">Save Changes</button>
              <button type="button" onClick={cancelEdit}>Cancel</button>
            </form>
          )}
        </div>
      )}

      {(isInstructor || isTeacher) && (
        <div className="card upload-content-panel">
          <h3>Upload Learning Content</h3>
          <form onSubmit={createContent} className="form-grid">
            <select
              value={contentForm.course}
              onChange={(e) => setContentForm((p) => ({ ...p, course: e.target.value }))}
              required
            >
              <option value="">Select course</option>
              {courses.filter(canEditCourse).map((course) => (
                <option key={course._id} value={course._id}>{course.title}</option>
              ))}
            </select>
            <input
              placeholder="Content title"
              value={contentForm.title}
              onChange={(e) => setContentForm((p) => ({ ...p, title: e.target.value }))}
              required
            />
            <select
              value={contentForm.type}
              onChange={(e) =>
                setContentForm((p) => ({
                  ...p,
                  type: e.target.value,
                }))
              }
            >
              <option value="video">Video</option>
              <option value="document">Document</option>
              <option value="link">Link</option>
              <option value="file">File</option>
            </select>
            {contentForm.type !== "link" && (
              <input
                type="file"
                accept={contentForm.type === "video" ? "video/*" : contentForm.type === "document" ? ".pdf,.doc,.docx,.ppt,.pptx,.txt" : "*"}
                onChange={(e) => setContentFile(e.target.files?.[0] || null)}
                required
              />
            )}
            {contentForm.type === "link" && (
              <input
                placeholder="Paste resource link"
                value={contentForm.resourceUrl}
                onChange={(e) => setContentForm((p) => ({ ...p, resourceUrl: e.target.value }))}
                required
              />
            )}
            <button type="submit">Upload Content</button>
          </form>
        </div>
      )}

      {!isStudent && (
        <div className="card workspace-section workspace-student">
          <h3>Learning Workspace</h3>
          <div className="inline-form">
            <select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)}>
              <option value="">Select course</option>
              {courses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}
            </select>
            {selectedCourseId && <button onClick={() => loadProgress(selectedCourseId)}>Load Progress</button>}
          </div>
          {selectedCourse && (
            <p>
              Course: <strong>{selectedCourse.title}</strong> | Teacher:{" "}
              <strong>{selectedCourse.assignedTeacher?.name || "Not assigned"}</strong>
            </p>
          )}

          {learningError && <p className="error">{learningError}</p>}

          <div className="workspace-row">
            {contents.map((content) => (
              <div key={content._id} className="list-item workspace-card">
                {editingContentId === content._id ? (
                  <form onSubmit={saveContentEdit} className="form-grid content-edit">
                    <input
                      placeholder="Content title"
                      value={editContent.title}
                      onChange={(e) => setEditContent((p) => ({ ...p, title: e.target.value }))}
                      required
                    />
                    <select
                      value={editContent.type}
                      onChange={(e) => setEditContent((p) => ({ ...p, type: e.target.value }))}
                    >
                      <option value="video">Video</option>
                      <option value="document">Document</option>
                      <option value="link">Link</option>
                      <option value="file">File</option>
                    </select>
                    <input
                      placeholder="Resource URL"
                      value={editContent.resourceUrl}
                      onChange={(e) => setEditContent((p) => ({ ...p, resourceUrl: e.target.value }))}
                      required
                    />
                    <div className="inline-form content-actions">
                      <button type="submit">Save</button>
                      <button type="button" onClick={cancelEditContent}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      <strong>{content.title}</strong>
                      <p>Type: {content.type}</p>
                      <a href={content.resourceUrl} target="_blank" rel="noreferrer">Open Resource</a>
                      {content.type === "video" && (
                        <video controls src={content.resourceUrl} />
                      )}
                    </div>
                    <div className="inline-form content-actions">
                      {canManageContent(content) && (
                        <>
                          <button onClick={() => startEditContent(content)} type="button">Edit</button>
                          <button onClick={() => deleteContent(content._id)} type="button">Delete</button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          {progress && (
            <div>
              <h4>Student Video Progress</h4>
              <p>Total Videos: {progress.totalVideos}</p>
              <div className="list">
                {progress.students.map((item) => (
                  <div key={item.student._id} className="list-item">
                    <span>{item.student.name} ({item.student.email})</span>
                    <span>{item.viewedVideos}/{item.totalVideos} videos ({item.completionPercent}%)</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card" style={{ marginTop: "12px" }}>
            <h4>Course Doubts Chat (Teacher & Student)</h4>
            <div className="inline-form">
              <select value={chatStudentId} onChange={(e) => setChatStudentId(e.target.value)}>
                {!chatStudents.length && <option value="">No enrolled students</option>}
                {chatStudents.map((student) => (
                  <option key={student._id} value={student._id}>
                    {student.name} ({student.email})
                  </option>
                ))}
              </select>
            </div>
            <ChatBox
              mode="course"
              courseId={selectedCourseId}
              studentId={chatStudentId}
              title="Chat For Doubts & Instructions"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default CoursesPage;

