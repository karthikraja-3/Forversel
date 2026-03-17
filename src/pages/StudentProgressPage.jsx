import { useEffect, useState } from "react";
import client from "../api/client.js";

const StudentProgressPage = () => {
  const [report, setReport] = useState(null);

  useEffect(() => {
    const load = async () => {
      const { data } = await client.get("/reports/student/me");
      setReport(data);
    };
    load();
  }, []);

  if (!report) {
    return (
      <div className="student-site-shell">
        <div className="card student-site-card">Loading progress...</div>
      </div>
    );
  }

  const scorePercent = Math.max(0, Math.min(100, Number(report.averageScore || 0)));
  const submissionDonePercent = report.totalEnrolledCourses
    ? Math.max(
      0,
      Math.min(100, Number(((report.totalSubmissions / Math.max(report.totalEnrolledCourses, 1)) * 100).toFixed(2)))
    )
    : 0;

  return (
    <div className="student-site-shell">
      <section className="student-site-hero">
        <p className="student-site-eyebrow">Performance Center</p>
        <h2>Academic Progress</h2>
        <p>Track your submissions and monitor overall performance.</p>
      </section>

      <section className="student-kpi-grid">
        <article className="student-kpi-card">
          <span>Enrolled Courses</span>
          <strong>{report.totalEnrolledCourses}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Total Submissions</span>
          <strong>{report.totalSubmissions}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Average Score</span>
          <strong>{report.averageScore}%</strong>
        </article>
      </section>

      <section className="card student-site-card">
        <div className="student-section-head">
          <h3>Performance Pie Overview</h3>
        </div>
        <div className="progress-pie-grid">
          <article className="progress-pie-card">
            <div
              className="progress-pie"
              style={{ background: `conic-gradient(#2563eb ${scorePercent}%, #dbeafe ${scorePercent}% 100%)` }}
            >
              <div className="progress-pie-hole">{Math.round(scorePercent)}%</div>
            </div>
            <strong>Average Score</strong>
          </article>
          <article className="progress-pie-card">
            <div
              className="progress-pie"
              style={{
                background: `conic-gradient(#0ea5e9 ${submissionDonePercent}%, #e2e8f0 ${submissionDonePercent}% 100%)`,
              }}
            >
              <div className="progress-pie-hole">{Math.round(submissionDonePercent)}%</div>
            </div>
            <strong>Submission Intensity</strong>
          </article>
        </div>
      </section>

      <section className="card student-site-card">
        <div className="student-section-head">
          <h3>Submission History</h3>
        </div>
        <div className="list">
          {report.submissions.map((s) => (
            <div key={s._id} className="list-item media-list-item student-site-list-item">
              <div className="media-thumb">
                <img
                  src="https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=320&q=80"
                  alt="Submission visual"
                  loading="lazy"
                />
              </div>
              <span>{s.assessment?.title}</span>
              <span>Status: {s.status} | Score: {s.score ?? "N/A"}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default StudentProgressPage;
