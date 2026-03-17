import { useEffect, useState } from "react";
import client from "../api/client.js";
import toast from "react-hot-toast";

const WeeklyInsightsPage = () => {
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchWeeklyInsights = async () => {
      try {
        // Fetch student's progress data
        const { data: progressData } = await client.get("/reports/student-progress");
        
        // Fetch enrolled courses
        const { data: enrollmentsData } = await client.get("/courses/enrollments/me");
        
        // Calculate weekly insights from the data
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);
        
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 7);
        
        // Filter submissions for this week
        const weeklySubmissions = (progressData.submissions || []).filter(submission => {
          const submittedAt = new Date(submission.submittedAt);
          return submittedAt >= startOfWeek && submittedAt < endOfWeek;
        });
        
        // Calculate time spent (estimated from submissions and video progress)
        const estimatedMinutesStudied = weeklySubmissions.length * 30; // 30 mins per assessment
        
        // Calculate completed lessons (from graded submissions)
        const completedLessons = weeklySubmissions.filter(s => s.status === 'graded').length;
        
        // Calculate attendance-like progress (based on enrolled courses and activity)
        const totalEnrolledCourses = enrollmentsData.length;
        const weeklyActivity = weeklySubmissions.length;
        const progressPercentage = totalEnrolledCourses > 0 
          ? Math.min(Math.round((weeklyActivity / (totalEnrolledCourses * 1)) * 100), 100)
          : 0;
        
        setInsights({
          totalEnrolledCourses,
          estimatedMinutesStudied,
          completedLessons,
          weeklyActivity,
          progressPercentage,
          weeklySubmissions: weeklySubmissions.length,
          averageScore: progressData.averageScore || 0,
          totalSubmissions: progressData.totalSubmissions || 0,
        });
      } catch (error) {
        console.error("Failed to load weekly insights:", error);
        // Set default values if fetch fails
        setInsights({
          totalEnrolledCourses: 0,
          estimatedMinutesStudied: 0,
          completedLessons: 0,
          weeklyActivity: 0,
          progressPercentage: 0,
          weeklySubmissions: 0,
          averageScore: 0,
          totalSubmissions: 0,
        });
      } finally {
        setLoading(false);
      }
    };

    fetchWeeklyInsights();
  }, []);

  if (loading) {
    return (
      <div className="card">
        <h3>Weekly Insights</h3>
        <p>Loading your weekly insights...</p>
      </div>
    );
  }

  return (
    <div className="student-site-shell">
      <section className="student-site-hero">
        <p className="student-site-eyebrow">My Progress</p>
        <h2>Weekly Insights</h2>
        <p>Track your learning performance and progress for this week.</p>
      </section>

      <section className="student-kpi-grid">
        <article className="student-kpi-card">
          <span>Time Studied This Week</span>
          <strong>{insights.estimatedMinutesStudied} mins</strong>
        </article>
        <article className="student-kpi-card">
          <span>Completed Lessons</span>
          <strong>{insights.completedLessons}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Weekly Activity</span>
          <strong>{insights.weeklyActivity} tasks</strong>
        </article>
      </section>

      <section className="student-site-grid">
        {/* Weekly Progress Indicator */}
        <div className="card student-site-card">
          <div className="student-section-head">
            <h3>Weekly Progress</h3>
          </div>
          <div className="progress-indicator-container">
            <div className="progress-circle">
              <svg viewBox="0 0 100 100" className="progress-ring">
                <circle
                  className="progress-ring-circle-bg"
                  cx="50"
                  cy="50"
                  r="45"
                  fill="transparent"
                  stroke="#e5e7eb"
                  strokeWidth="8"
                />
                <circle
                  className="progress-ring-circle"
                  cx="50"
                  cy="50"
                  r="45"
                  fill="transparent"
                  stroke="#3b82f6"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${insights.progressPercentage * 2.83} 283`}
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <div className="progress-percentage">
                <strong>{insights.progressPercentage}%</strong>
                <span>Complete</span>
              </div>
            </div>
            <p className="progress-description">
              {insights.progressPercentage >= 75 
                ? "Excellent progress this week! Keep it up!"
                : insights.progressPercentage >= 50 
                ? "Good progress! You're on the right track."
                : insights.progressPercentage > 0 
                ? "You've started this week. Keep learning!"
                : "Start learning to track your weekly progress."}
            </p>
          </div>
        </div>

        {/* Course Activity Summary */}
        <div className="card student-site-card">
          <div className="student-section-head">
            <h3>Course Activity</h3>
          </div>
          <div className="list">
            <div className="list-item student-site-list-item">
              <div>
                <strong>Enrolled Courses</strong>
                <p>Total courses you're learning</p>
              </div>
              <small>{insights.totalEnrolledCourses}</small>
            </div>
            <div className="list-item student-site-list-item">
              <div>
                <strong>Submissions This Week</strong>
                <p>Assessments submitted</p>
              </div>
              <small>{insights.weeklySubmissions}</small>
            </div>
            <div className="list-item student-site-list-item">
              <div>
                <strong>Total Submissions</strong>
                <p>All time submissions</p>
              </div>
              <small>{insights.totalSubmissions}</small>
            </div>
            <div className="list-item student-site-list-item">
              <div>
                <strong>Average Score</strong>
                <p>Performance across all assessments</p>
              </div>
              <small>{insights.averageScore}%</small>
            </div>
          </div>
        </div>
      </section>

      {/* Weekly Summary Card */}
      <section className="card">
        <h3>Weekly Summary</h3>
        <div className="form-grid">
          <div>
            <p><strong>This Week:</strong></p>
            <ul>
              <li>You studied for approximately {insights.estimatedMinutesStudied} minutes</li>
              <li>You completed {insights.completedLessons} lessons</li>
              <li>You submitted {insights.weeklySubmissions} assessments</li>
              <li>Your weekly progress is {insights.progressPercentage}%</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};

export default WeeklyInsightsPage;
