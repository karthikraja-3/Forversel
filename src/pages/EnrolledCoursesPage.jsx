import { useEffect, useState } from "react";
import client from "../api/client.js";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

const EnrolledCoursesPage = () => {
  const [allCourses, setAllCourses] = useState([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        // Fetch all courses
        const { data: courses } = await client.get("/courses");
        // Fetch enrolled courses
        const { data: enrollments } = await client.get("/courses/enrollments/me");
        
        // Get enrolled course IDs
        const enrolledIds = new Set((enrollments || []).map(e => e.course?._id));
        setEnrolledCourseIds(enrolledIds);
        
        // Filter out enrolled courses - show only NOT enrolled
        const notEnrolled = (courses || []).filter(c => !enrolledIds.has(c._id));
        setAllCourses(notEnrolled);
      } catch (error) {
        toast.error("Failed to load courses");
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, []);

  const handleEnroll = async (courseId) => {
    try {
      await client.post(`/courses/${courseId}/enroll`);
      toast.success("Successfully enrolled in course!");
      // Remove from current list and refresh
      setEnrolledCourseIds(prev => new Set([...prev, courseId]));
      setAllCourses(prev => prev.filter(c => c._id !== courseId));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to enroll");
    }
  };

  if (loading) {
    return (
      <div className="card">
        <h3>New Courses</h3>
        <p>Loading courses...</p>
      </div>
    );
  }

  return (
    <div className="student-site-shell">
      <section className="student-site-hero">
        <p className="student-site-eyebrow">Discover</p>
        <h2>New Courses</h2>
        <p>Explore and enroll in new courses to expand your knowledge.</p>
      </section>

      {allCourses.length === 0 ? (
        <div className="card">
          <p>No new courses available for enrollment at the moment.</p>
          <button onClick={() => navigate("/courses")} className="btn btn-primary">
            Browse All Courses
          </button>
        </div>
      ) : (
        <div className="grid-2">
          {allCourses.map((course) => (
            <div key={course._id} className="card">
              <h3>{course.title || "Untitled Course"}</h3>
              <p>{course.description || "No description available."}</p>
              <div className="form-grid">
                <small>
                  Teacher: {course.assignedTeacher?.name || "Not assigned"}
                </small>
                <button
                  type="button"
                  onClick={() => handleEnroll(course._id)}
                  className="btn btn-primary"
                >
                  Enroll Now
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default EnrolledCoursesPage;
