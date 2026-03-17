import { useEffect, useState } from "react";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import toast from "react-hot-toast";

const buildPieGradient = (segments) => {
  const total = segments.reduce((sum, item) => sum + item.value, 0);
  if (!total) return "conic-gradient(#d1d5db 0 100%)";

  let current = 0;
  const stops = segments.map((item) => {
    const start = (current / total) * 100;
    current += item.value;
    const end = (current / total) * 100;
    return `${item.color} ${start}% ${end}%`;
  });

  return `conic-gradient(${stops.join(", ")})`;
};

const PieCard = ({ title, segments, centerLabel }) => (
  <div className="card metric-list-card pie-card">
    <h4>{title}</h4>
    <div className="pie-layout">
      <div className="pie-ring" style={{ background: buildPieGradient(segments) }} aria-hidden="true">
        <div className="pie-hole">
          <span>{centerLabel}</span>
        </div>
      </div>
      <div className="pie-legend">
        {segments.map((segment) => (
          <div key={segment.label} className="pie-legend-item">
            <span className="pie-dot" style={{ backgroundColor: segment.color }} />
            <span>{segment.label}</span>
            <strong>{segment.value}</strong>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const AdminReportsPage = () => {
  const { auth } = useAuth();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [report, setReport] = useState(null);
  const [showAtRiskOnly, setShowAtRiskOnly] = useState(false);
  const [advancedAnalytics, setAdvancedAnalytics] = useState(null);
  const [loadingAdvanced, setLoadingAdvanced] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data } = await client.get("/courses");
      setCourses(data);
    };
    load();
  }, []);

  useEffect(() => {
    if (auth.user.role !== "instructor") return;

    const loadAdvancedAnalytics = async () => {
      setLoadingAdvanced(true);
      try {
        const { data } = await client.get("/reports/advanced-analytics");
        setAdvancedAnalytics(data);
      } catch (error) {
        toast.error(error.response?.data?.message || "Failed to load advanced analytics");
      } finally {
        setLoadingAdvanced(false);
      }
    };

    loadAdvancedAnalytics();
  }, [auth.user.role]);

  const generate = async () => {
    if (!courseId) return;
    const { data } = await client.get(`/reports/course/${courseId}`);
    setReport(data);
  };

  const shareWithInstructors = async () => {
    if (!courseId) return;
    const { data } = await client.post(`/reports/course/${courseId}/share`);
    toast.success(`Report sent to ${data.sent} instructors`);
  };

  const getSelectedCourseTitle = () => {
    return courses.find((course) => course._id === courseId)?.title || "course-report";
  };

  const downloadTextFile = (filename, content, mime) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    if (!report) return;
    const header = [
      "Student Name",
      "Student Email",
      "Submitted",
      "Pending",
      "Inactive",
      "Viewed Videos",
      "Total Videos",
      "Video Completion (%)",
    ];
    const rows = report.studentStatus.map((item) => ([
      item.student.name,
      item.student.email,
      item.submitted,
      item.pending,
      item.inactive ? "Yes" : "No",
      item.viewedVideos,
      item.totalVideos,
      item.videoCompletionPercent,
    ]));
    const csv = [header, ...rows]
      .map((row) => row.map((col) => `"${String(col).replaceAll("\"", "\"\"")}"`).join(","))
      .join("\n");

    const prefix = [
      `Course,${getSelectedCourseTitle()}`,
      `Total Students,${report.totalStudents}`,
      `Total Assessments,${report.totalAssessments}`,
      `Total Videos,${report.totalVideos}`,
      `Submission Rate,${report.submissionRate}%`,
      `Average Performance,${report.averageScore}%`,
      "",
    ].join("\n");

    downloadTextFile(`${getSelectedCourseTitle()}-report.csv`, `${prefix}${csv}`, "text/csv;charset=utf-8");
    toast.success("CSV exported");
  };

  const exportTxt = () => {
    if (!report) return;
    const lines = [
      `Course: ${getSelectedCourseTitle()}`,
      `Total Students: ${report.totalStudents}`,
      `Total Assessments: ${report.totalAssessments}`,
      `Total Videos: ${report.totalVideos}`,
      `Submission Rate: ${report.submissionRate}%`,
      `Average Performance: ${report.averageScore}%`,
      `Late Submissions: ${report.lateSubmissions}`,
      `Inactive Students: ${report.inactiveStudents}`,
      `At-Risk Students: ${report.atRiskStudents}`,
      "",
      "Student Breakdown:",
      ...report.studentStatus.map(
        (item) =>
          `- ${item.student.name} (${item.student.email}) | Submitted: ${item.submitted}, Pending: ${item.pending}, Video: ${item.viewedVideos}/${item.totalVideos} (${item.videoCompletionPercent}%), Inactive: ${item.inactive ? "Yes" : "No"}`
      ),
    ];
    downloadTextFile(`${getSelectedCourseTitle()}-report.txt`, lines.join("\n"), "text/plain;charset=utf-8");
    toast.success("TXT exported");
  };

  const estimatedExpectedSubmissions = advancedAnalytics?.overview?.submissionRate
    ? Math.round((advancedAnalytics.overview.totalSubmissions * 100) / advancedAnalytics.overview.submissionRate)
    : 0;
  const remainingSubmissions = Math.max(
    estimatedExpectedSubmissions - (advancedAnalytics?.overview?.totalSubmissions || 0),
    0
  );
  const gradedSubmissions = Math.round(
    ((advancedAnalytics?.overview?.totalSubmissions || 0) * (advancedAnalytics?.overview?.gradedRate || 0)) / 100
  );
  const ungradedSubmissions = Math.max((advancedAnalytics?.overview?.totalSubmissions || 0) - gradedSubmissions, 0);

  const submissionPie = [
    { label: "Submitted", value: advancedAnalytics?.overview?.totalSubmissions || 0, color: "#22c55e" },
    { label: "Remaining", value: remainingSubmissions, color: "#f97316" },
  ];

  const gradingPie = [
    { label: "Graded", value: gradedSubmissions, color: "#3b82f6" },
    { label: "Ungraded", value: ungradedSubmissions, color: "#ef4444" },
  ];

  const riskPie = [
    { label: "High Risk", value: advancedAnalytics?.studentInsights?.riskDistribution?.high || 0, color: "#dc2626" },
    { label: "Medium Risk", value: advancedAnalytics?.studentInsights?.riskDistribution?.medium || 0, color: "#f59e0b" },
    { label: "Low Risk", value: advancedAnalytics?.studentInsights?.riskDistribution?.low || 0, color: "#16a34a" },
  ];

  return (
    <div className="card">
      <h3>Course-wise Academic Monitoring</h3>
      <div className="inline-form">
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">Select course</option>
          {courses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}
        </select>
        <button onClick={generate}>Generate Report</button>
        {auth.user.role === "teacher" && <button onClick={shareWithInstructors}>Send To Instructor Dashboard</button>}
      </div>
      <label>
        <input
          type="checkbox"
          checked={showAtRiskOnly}
          onChange={(e) => setShowAtRiskOnly(e.target.checked)}
        />
        Show only at-risk students
      </label>

      {report && (
        <div>
          <div className="inline-form">
            <button onClick={exportCsv}>Download CSV</button>
            <button onClick={exportTxt}>Download TXT</button>
          </div>
          <p>Total Students: {report.totalStudents}</p>
          <p>Total Assessments: {report.totalAssessments}</p>
          <p>Total Videos: {report.totalVideos}</p>
          <p>Submission Rate: {report.submissionRate}%</p>
          <p>Average Performance: {report.averageScore}%</p>
          <p>Late Submissions: {report.lateSubmissions}</p>
          <p>Inactive Students: {report.inactiveStudents}</p>
          <p>At-Risk Students: {report.atRiskStudents}</p>
          <div className="list">
            {report.studentStatus
              .filter((item) => {
                if (!showAtRiskOnly) return true;
                return item.pending > 0 && item.videoCompletionPercent < 50;
              })
              .map((item, index) => (
              <div key={item.student._id} className="list-item media-list-item">
                <div className="media-thumb">
                  <img
                    src={`https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?auto=format&fit=crop&w=320&q=80&sig=${index}`}
                    alt="Student visual"
                    loading="lazy"
                  />
                </div>
                <span>{item.student.name}</span>
                <span>
                  Submitted: {item.submitted}, Pending: {item.pending}, Inactive: {item.inactive ? "Yes" : "No"}, Video:
                  {" "}{item.viewedVideos}/{item.totalVideos} ({item.videoCompletionPercent}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {auth.user.role === "instructor" && (
        <div className="advanced-analytics-wrap">
          <h3>Advanced Performance Analytics</h3>
          {loadingAdvanced && <p>Loading analytics...</p>}
          {!loadingAdvanced && advancedAnalytics && (
            <>
              <p>Last updated: {new Date(advancedAnalytics.generatedAt).toLocaleString()}</p>
              <div className="stats-grid">
                <div className="stat">
                  <strong>Total Students</strong>
                  <span>{advancedAnalytics.overview.totalStudents}</span>
                </div>
                <div className="stat">
                  <strong>Total Teachers</strong>
                  <span>{advancedAnalytics.overview.totalTeachers}</span>
                </div>
                <div className="stat">
                  <strong>Submission Rate</strong>
                  <span>{advancedAnalytics.overview.submissionRate}%</span>
                </div>
                <div className="stat">
                  <strong>Average Score</strong>
                  <span>{advancedAnalytics.overview.averageScore}%</span>
                </div>
                <div className="stat">
                  <strong>Graded Rate</strong>
                  <span>{advancedAnalytics.overview.gradedRate}%</span>
                </div>
                <div className="stat">
                  <strong>At-Risk Students</strong>
                  <span>{advancedAnalytics.overview.atRiskStudents}</span>
                </div>
              </div>

              <div className="pie-grid">
                <PieCard
                  title="Submission Completion"
                  segments={submissionPie}
                  centerLabel={`${advancedAnalytics.overview.submissionRate}%`}
                />
                <PieCard
                  title="Grading Progress"
                  segments={gradingPie}
                  centerLabel={`${advancedAnalytics.overview.gradedRate}%`}
                />
                <PieCard
                  title="Student Risk Split"
                  segments={riskPie}
                  centerLabel={`${advancedAnalytics.overview.atRiskStudents}`}
                />
              </div>

              <div className="grid-2">
                <div className="card metric-list-card">
                  <h4>Top Teachers By Performance</h4>
                  <div className="list">
                    {advancedAnalytics.teacherInsights.topTeachers.length === 0 && <p>No teacher analytics available.</p>}
                    {advancedAnalytics.teacherInsights.topTeachers.map((item) => (
                      <div key={item.teacherId} className="list-item">
                        <div>
                          <strong>{item.teacher.name}</strong>
                          <p>{item.teacher.email}</p>
                        </div>
                        <div>
                          <small>Avg Score: {item.averageScore}%</small><br />
                          <small>Submission: {item.submissionRate}%</small><br />
                          <small>At-Risk: {item.atRiskStudents}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card metric-list-card">
                  <h4>Student Risk Distribution</h4>
                  <div className="list">
                    <div className="list-item">
                      <span>High Risk</span>
                      <strong>{advancedAnalytics.studentInsights.riskDistribution.high}</strong>
                    </div>
                    <div className="list-item">
                      <span>Medium Risk</span>
                      <strong>{advancedAnalytics.studentInsights.riskDistribution.medium}</strong>
                    </div>
                    <div className="list-item">
                      <span>Low Risk</span>
                      <strong>{advancedAnalytics.studentInsights.riskDistribution.low}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid-2">
                <div className="card metric-list-card">
                  <h4>Top Student Performers</h4>
                  <div className="list">
                    {advancedAnalytics.studentInsights.topPerformers.map((item) => (
                      <div key={item.studentId} className="list-item">
                        <span>{item.student.name}</span>
                        <span>{item.averageScore}% | Completion {item.completionRate}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card metric-list-card">
                  <h4>Students Needing Attention</h4>
                  <div className="list">
                    {advancedAnalytics.studentInsights.needsAttention.map((item) => (
                      <div key={item.studentId} className="list-item">
                        <span>{item.student.name}</span>
                        <span>{item.riskLevel.toUpperCase()} | Pending {item.pending} | {item.averageScore}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="card metric-list-card">
                <h4>Course Health</h4>
                <div className="list">
                  {advancedAnalytics.courseHealth.map((item) => (
                    <div key={item.courseId} className="list-item analytics-course-row">
                      <div>
                        <strong>{item.title}</strong>
                        <p>Teacher: {item.teacher?.name || "Not assigned"}</p>
                        <small>Students: {item.students} | At-Risk: {item.atRiskStudents}</small>
                      </div>
                      <div className="analytics-rate-wrap">
                        <small>Submission {item.submissionRate}%</small>
                        <div className="analytics-rate-bar">
                          <span style={{ width: `${Math.min(Math.max(item.submissionRate, 0), 100)}%` }} />
                        </div>
                        <small>Average Score {item.averageScore}%</small>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminReportsPage;
