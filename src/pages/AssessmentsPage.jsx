import { useEffect, useMemo, useRef, useState } from "react";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import PanelTrianglesOverlay from "../components/PanelTrianglesOverlay.jsx";

const AssessmentsPage = () => {
  const { auth } = useAuth();
  const [courses, setCourses] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [courseContents, setCourseContents] = useState([]);
  const [selectedSourceContentIds, setSelectedSourceContentIds] = useState([]);
  const [generatorConfig, setGeneratorConfig] = useState({ questionCount: 5, marksPerQuestion: 1 });
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatorMessage, setGeneratorMessage] = useState("");
  const [monitorData, setMonitorData] = useState([]);
  const [create, setCreate] = useState({
    course: "",
    title: "",
    description: "",
    dueDate: "",
    quizQuestions: [{ prompt: "", options: ["", ""], correctOptionIndex: 0, marks: 1 }],
  });
  const [submit, setSubmit] = useState({ assessment: "", answerText: "" });
  const [quizSelections, setQuizSelections] = useState({});
  const [submissionFile, setSubmissionFile] = useState(null);
  const [mySubmissions, setMySubmissions] = useState([]);
  const [reviewAssessmentId, setReviewAssessmentId] = useState("");
  const [reviewSubmissions, setReviewSubmissions] = useState([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [gradingDrafts, setGradingDrafts] = useState({});
  const [gradingSubmissionId, setGradingSubmissionId] = useState("");
  const fileInputRef = useRef(null);
  const isStudent = auth.user.role === "student";
  const isInstructor = auth.user.role === "instructor";
  const isTeacher = auth.user.role === "teacher";
  const canCreateQuiz = auth.user.role === "teacher" || auth.user.role === "instructor";

  const canManageCourse = (course) =>
    isInstructor || (isTeacher && course.assignedTeacher && course.assignedTeacher._id === auth.user.id);

  const managedCourses = useMemo(
    () => (canCreateQuiz ? courses.filter(canManageCourse) : []),
    [canCreateQuiz, courses, auth.user.id, isInstructor, isTeacher]
  );

  const selectedAssessment = useMemo(
    () => assessments.find((item) => item._id === submit.assessment) || null,
    [assessments, submit.assessment]
  );

  const managedAssessmentOptions = useMemo(() => {
    if (!canCreateQuiz) return [];
    const managedCourseIds = new Set(managedCourses.map((course) => String(course._id)));
    return assessments.filter((assessment) => managedCourseIds.has(String(assessment.course)));
  }, [assessments, canCreateQuiz, managedCourses]);

  const loadData = async () => {
    const requests = [client.get("/courses"), client.get("/assessments")];
    if (isStudent) {
      requests.push(client.get("/submissions/me"));
    } else if (isInstructor) {
      requests.push(client.get("/assessments/monitor"));
    }

    const [cRes, aRes, thirdRes] = await Promise.all(requests);
    setCourses(cRes.data);
    setAssessments(aRes.data);
    if (isStudent && thirdRes) {
      setMySubmissions(thirdRes.data);
    }
    if (isInstructor && thirdRes) {
      setMonitorData(thirdRes.data);
    }
  };

  useEffect(() => {
    loadData();
  }, [isInstructor, isStudent]);

  useEffect(() => {
    if (!canCreateQuiz || !create.course) {
      setCourseContents([]);
      setSelectedSourceContentIds([]);
      return;
    }

    const loadCourseContent = async () => {
      try {
        const { data } = await client.get(`/content/course/${create.course}`);
        const aiFriendly = data.filter((item) => item.type === "document" || item.type === "video");
        setCourseContents(aiFriendly);
        setSelectedSourceContentIds(aiFriendly.map((item) => item._id));
      } catch {
        setCourseContents([]);
        setSelectedSourceContentIds([]);
      }
    };

    loadCourseContent();
  }, [canCreateQuiz, create.course]);

  useEffect(() => {
    if (!canCreateQuiz) return;
    if (reviewAssessmentId && managedAssessmentOptions.some((item) => item._id === reviewAssessmentId)) return;
    setReviewAssessmentId(managedAssessmentOptions[0]?._id || "");
  }, [canCreateQuiz, managedAssessmentOptions, reviewAssessmentId]);

  const addQuestion = () => {
    setCreate((prev) => ({
      ...prev,
      quizQuestions: [...prev.quizQuestions, { prompt: "", options: ["", ""], correctOptionIndex: 0, marks: 1 }],
    }));
  };

  const removeQuestion = (questionIndex) => {
    setCreate((prev) => {
      if (prev.quizQuestions.length === 1) return prev;
      return {
        ...prev,
        quizQuestions: prev.quizQuestions.filter((_, index) => index !== questionIndex),
      };
    });
  };

  const updateQuestion = (questionIndex, key, value) => {
    setCreate((prev) => ({
      ...prev,
      quizQuestions: prev.quizQuestions.map((question, index) => {
        if (index !== questionIndex) return question;
        return { ...question, [key]: value };
      }),
    }));
  };

  const addOption = (questionIndex) => {
    setCreate((prev) => ({
      ...prev,
      quizQuestions: prev.quizQuestions.map((question, index) => {
        if (index !== questionIndex) return question;
        return { ...question, options: [...question.options, ""] };
      }),
    }));
  };

  const removeOption = (questionIndex, optionIndex) => {
    setCreate((prev) => ({
      ...prev,
      quizQuestions: prev.quizQuestions.map((question, index) => {
        if (index !== questionIndex || question.options.length <= 2) return question;
        const nextOptions = question.options.filter((_, oIndex) => oIndex !== optionIndex);
        const nextCorrect = Math.min(question.correctOptionIndex, nextOptions.length - 1);
        return { ...question, options: nextOptions, correctOptionIndex: nextCorrect };
      }),
    }));
  };

  const updateOption = (questionIndex, optionIndex, value) => {
    setCreate((prev) => ({
      ...prev,
      quizQuestions: prev.quizQuestions.map((question, index) => {
        if (index !== questionIndex) return question;
        return {
          ...question,
          options: question.options.map((option, oIndex) => (oIndex === optionIndex ? value : option)),
        };
      }),
    }));
  };

  const createAssessment = async (e) => {
    e.preventDefault();
    const payload = {
      ...create,
      quizQuestions: create.quizQuestions.map((question) => ({
        ...question,
        marks: Number(question.marks || 1),
      })),
    };
    await client.post("/assessments", payload);
    setCreate({
      course: "",
      title: "",
      description: "",
      dueDate: "",
      quizQuestions: [{ prompt: "", options: ["", ""], correctOptionIndex: 0, marks: 1 }],
    });
    loadData();
  };

  const toggleSourceContent = (contentId) => {
    setSelectedSourceContentIds((prev) =>
      prev.includes(contentId) ? prev.filter((id) => id !== contentId) : [...prev, contentId]
    );
  };

  const autoGenerateQuestions = async () => {
    if (!create.course) return;
    setIsGenerating(true);
    setGeneratorMessage("");
    try {
      const { data } = await client.post("/assessments/generate-from-content", {
        courseId: create.course,
        contentIds: selectedSourceContentIds,
        questionCount: Number(generatorConfig.questionCount || 5),
        marksPerQuestion: Number(generatorConfig.marksPerQuestion || 1),
      });

      setCreate((prev) => ({
        ...prev,
        quizQuestions: data.questions,
      }));
      setGeneratorMessage(
        `Generated ${data.questions.length} questions from ${data.sourceContentCount} content items (${data.provider}).`
      );
    } catch (error) {
      setGeneratorMessage(error.response?.data?.message || "Quiz generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const submitAssessment = async (e) => {
    e.preventDefault();
    const body = new FormData();
    body.append("assessment", submit.assessment);
    body.append("answerText", submit.answerText);
    if (selectedAssessment?.quizQuestions?.length) {
      const answers = selectedAssessment.quizQuestions
        .map((question) => {
          if (quizSelections[question._id] === undefined) return null;
          return {
            questionId: question._id,
            selectedOptionIndex: Number(quizSelections[question._id]),
          };
        })
        .filter(Boolean);
      body.append("quizAnswers", JSON.stringify(answers));
    }
    if (submissionFile) {
      body.append("submissionFile", submissionFile);
    }

    await client.post("/submissions", body, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setSubmit({ assessment: "", answerText: "" });
    setQuizSelections({});
    setSubmissionFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    alert("Submitted");
    loadData();
  };

  const deleteScheduledQuiz = async (assessmentId) => {
    if (!canCreateQuiz) return;
    if (!window.confirm("Delete this quiz schedule? This will remove related submissions too.")) return;
    await client.delete(`/assessments/${assessmentId}`);
    await loadData();
  };

  const loadReviewSubmissions = async (assessmentId) => {
    if (!assessmentId) {
      setReviewSubmissions([]);
      setGradingDrafts({});
      return;
    }

    setReviewLoading(true);
    try {
      const { data } = await client.get(`/submissions?assessmentId=${assessmentId}`);
      setReviewSubmissions(data);
      setReviewError("");
      const initialDrafts = data.reduce((acc, item) => {
        const suggested = typeof item.score === "number" ? item.score : item.autoScore ?? 0;
        acc[item._id] = {
          score: suggested,
          feedback: item.feedback || "",
        };
        return acc;
      }, {});
      setGradingDrafts(initialDrafts);
    } catch (error) {
      setReviewSubmissions([]);
      setGradingDrafts({});
      setReviewError(error.response?.data?.message || "Unable to load quiz submissions");
    } finally {
      setReviewLoading(false);
    }
  };

  useEffect(() => {
    if (!canCreateQuiz) return;
    loadReviewSubmissions(reviewAssessmentId);
  }, [canCreateQuiz, reviewAssessmentId]);

  const updateDraftScore = (submissionId, value) => {
    setGradingDrafts((prev) => ({
      ...prev,
      [submissionId]: {
        score: Number(value || 0),
        feedback: prev[submissionId]?.feedback || "",
      },
    }));
  };

  const updateDraftFeedback = (submissionId, value) => {
    setGradingDrafts((prev) => ({
      ...prev,
      [submissionId]: {
        score: Number(prev[submissionId]?.score || 0),
        feedback: value,
      },
    }));
  };

  const gradeSubmission = async (submissionId) => {
    const draft = gradingDrafts[submissionId] || { score: 0, feedback: "" };
    setGradingSubmissionId(submissionId);
    try {
      await client.put(`/submissions/${submissionId}/grade`, {
        score: Number(draft.score || 0),
        feedback: draft.feedback || "",
      });
      await loadReviewSubmissions(reviewAssessmentId);
    } finally {
      setGradingSubmissionId("");
    }
  };

  return (
    <div className={`grid-2 ${isStudent ? "student-dashboard-layout" : ""}`}>
      {canCreateQuiz && (
        <div className="card">
          <h3>Quiz Publisher</h3>
          <form onSubmit={createAssessment} className="form-grid">
            <select value={create.course} onChange={(e) => setCreate((p) => ({ ...p, course: e.target.value }))} required>
              <option value="">Select course</option>
              {managedCourses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}
            </select>
            <input placeholder="Quiz title" value={create.title} onChange={(e) => setCreate((p) => ({ ...p, title: e.target.value }))} required />
            <textarea placeholder="Description" value={create.description} onChange={(e) => setCreate((p) => ({ ...p, description: e.target.value }))} />
            <input type="datetime-local" value={create.dueDate} onChange={(e) => setCreate((p) => ({ ...p, dueDate: e.target.value }))} required />
            <div className="list-item" style={{ flexDirection: "column", alignItems: "stretch", gap: "8px" }}>
              <strong>AI Quiz Generator (From Documents/Videos)</strong>
              <div className="inline-form">
                <input
                  type="number"
                  min="1"
                  max="20"
                  placeholder="Question count"
                  value={generatorConfig.questionCount}
                  onChange={(e) =>
                    setGeneratorConfig((prev) => ({ ...prev, questionCount: Number(e.target.value || 5) }))
                  }
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Marks per question"
                  value={generatorConfig.marksPerQuestion}
                  onChange={(e) =>
                    setGeneratorConfig((prev) => ({ ...prev, marksPerQuestion: Number(e.target.value || 1) }))
                  }
                />
                <button type="button" onClick={autoGenerateQuestions} disabled={isGenerating || !create.course}>
                  {isGenerating ? "Generating..." : "Auto Generate"}
                </button>
              </div>
              <div className="list">
                {courseContents.length === 0 && <small>No document/video content found for this course.</small>}
                {courseContents.map((item) => (
                  <label key={item._id}>
                    <input
                      type="checkbox"
                      checked={selectedSourceContentIds.includes(item._id)}
                      onChange={() => toggleSourceContent(item._id)}
                    />
                    {item.title} ({item.type})
                  </label>
                ))}
              </div>
              {generatorMessage && <small>{generatorMessage}</small>}
            </div>
            <div className="list">
              {create.quizQuestions.map((question, questionIndex) => (
                <div key={`question-${questionIndex}`} className="list-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
                  <input
                    placeholder={`Question ${questionIndex + 1}`}
                    value={question.prompt}
                    onChange={(e) => updateQuestion(questionIndex, "prompt", e.target.value)}
                    required
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Marks"
                    value={question.marks}
                    onChange={(e) => updateQuestion(questionIndex, "marks", Number(e.target.value || 1))}
                    required
                  />
                  <div className="list">
                    {question.options.map((option, optionIndex) => (
                      <div key={`question-${questionIndex}-option-${optionIndex}`} className="inline-form">
                        <input
                          placeholder={`Option ${optionIndex + 1}`}
                          value={option}
                          onChange={(e) => updateOption(questionIndex, optionIndex, e.target.value)}
                          required
                        />
                        <label>
                          <input
                            type="radio"
                            name={`correct-${questionIndex}`}
                            checked={question.correctOptionIndex === optionIndex}
                            onChange={() => updateQuestion(questionIndex, "correctOptionIndex", optionIndex)}
                          />
                          Correct
                        </label>
                        <button type="button" onClick={() => removeOption(questionIndex, optionIndex)}>Remove Option</button>
                      </div>
                    ))}
                  </div>
                  <div className="inline-form">
                    <button type="button" onClick={() => addOption(questionIndex)}>Add Option</button>
                    <button type="button" onClick={() => removeQuestion(questionIndex)}>Remove Question</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="inline-form">
              <button type="button" onClick={addQuestion}>Add Question</button>
              <button type="submit">Publish Quiz</button>
            </div>
          </form>
        </div>
      )}

      {auth.user.role === "student" && (
        <div className="card student-panel-card student-site-card">
          <PanelTrianglesOverlay count={10} />
          <h3>Attend Quiz</h3>
          <form onSubmit={submitAssessment} className="form-grid">
            <select value={submit.assessment} onChange={(e) => setSubmit((p) => ({ ...p, assessment: e.target.value }))} required>
              <option value="">Select quiz</option>
              {assessments.map((a) => <option key={a._id} value={a._id}>{a.title}</option>)}
            </select>
            {selectedAssessment?.quizQuestions?.length > 0 && (
              <div className="list">
                {selectedAssessment.quizQuestions.map((question, index) => (
                  <div key={question._id} className="list-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
                    <strong>{index + 1}. {question.prompt}</strong>
                    <div className="list">
                      {question.options.map((option, optionIndex) => (
                        <label key={`${question._id}-${optionIndex}`}>
                          <input
                            type="radio"
                            name={`attempt-${question._id}`}
                            value={optionIndex}
                            checked={Number(quizSelections[question._id]) === optionIndex}
                            onChange={(e) => setQuizSelections((prev) => ({ ...prev, [question._id]: Number(e.target.value) }))}
                          />
                          {option}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <textarea placeholder="Optional written answer" value={submit.answerText} onChange={(e) => setSubmit((p) => ({ ...p, answerText: e.target.value }))} />
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
            />
            <button type="submit">Submit Quiz</button>
          </form>
          <div className="list">
            {mySubmissions.slice(0, 4).map((item) => (
              <div key={item._id} className="list-item">
                <div>
                  <strong>{item.assessment?.title || "Quiz"}</strong>
                  <p>Status: {item.status}</p>
                </div>
                <small>Score: {typeof item.score === "number" ? item.score : item.autoScore ?? "-"}</small>
              </div>
            ))}
          </div>
        </div>
      )}

      {isInstructor && (
        <div className="card">
          <h3>Instructor Quiz Monitor</h3>
          <div className="list">
            {monitorData.length === 0 && <p>No quizzes available for monitoring.</p>}
            {monitorData.map((quiz) => (
              <div key={quiz._id} className="list-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
                <strong>{quiz.title}</strong>
                <p>Course: {quiz.course?.title || "N/A"}</p>
                <p>Questions: {quiz.questionCount} | Submissions: {quiz.totalSubmissions} | Pending review: {quiz.pendingReview}</p>
                <p>Average score: {quiz.averageScore}</p>
                <small>Due: {new Date(quiz.dueDate).toLocaleString()}</small>
              </div>
            ))}
          </div>
        </div>
      )}

      {canCreateQuiz && (
        <div className="card review-panel-container">
          <h3>Teacher Answer Review Panel</h3>
          <div className="inline-form">
            <select value={reviewAssessmentId} onChange={(e) => setReviewAssessmentId(e.target.value)}>
              <option value="">Select quiz schedule</option>
              {managedAssessmentOptions.map((assessment) => (
                <option key={assessment._id} value={assessment._id}>{assessment.title}</option>
              ))}
            </select>
            <button type="button" onClick={() => loadReviewSubmissions(reviewAssessmentId)} disabled={!reviewAssessmentId || reviewLoading}>
              {reviewLoading ? "Loading..." : "Refresh"}
            </button>
          </div>
          {reviewError && <p className="error">{reviewError}</p>}
          {!reviewLoading && !reviewError && reviewAssessmentId && reviewSubmissions.length === 0 && (
            <p>No student submissions available for this quiz yet.</p>
          )}
          <div className="review-panel-scroll">
            {reviewSubmissions.map((submission) => {
              const questions = submission.assessment?.quizQuestions || [];
              const answerMap = new Map(
                (submission.quizAnswers || []).map((answer) => [String(answer.questionId), Number(answer.selectedOptionIndex)])
              );
              const calculatedScore = questions.reduce((sum, question) => {
                const selectedIndex = answerMap.get(String(question._id));
                if (selectedIndex === question.correctOptionIndex) return sum + Number(question.marks || 1);
                return sum;
              }, 0);
              const draft = gradingDrafts[submission._id] || { score: submission.score ?? calculatedScore, feedback: submission.feedback || "" };

              return (
                <div key={submission._id} className="list-item" style={{ flexDirection: "column", alignItems: "stretch", gap: "10px" }}>
                  <div>
                    <strong>{submission.student?.name || "Student"}</strong>
                    <p>{submission.student?.email || "N/A"}</p>
                    <p>Submitted: {new Date(submission.submittedAt).toLocaleString()}</p>
                    <p>Auto Score: {calculatedScore} | Current Score: {typeof submission.score === "number" ? submission.score : "-"}</p>
                  </div>
                  <div className="list">
                    {questions.map((question, index) => {
                      const selectedIndex = answerMap.get(String(question._id));
                      const hasAnswer = selectedIndex !== undefined;
                      const isCorrect = hasAnswer && selectedIndex === question.correctOptionIndex;
                      return (
                        <div key={question._id} className="list-item" style={{ flexDirection: "column", alignItems: "stretch" }}>
                          <strong>{index + 1}. {question.prompt}</strong>
                          <p>Student Answer: {hasAnswer ? question.options?.[selectedIndex] || "Option not found" : "Not answered"}</p>
                          <p>Correct Answer: {question.options?.[question.correctOptionIndex] || "N/A"}</p>
                          <p>Status: {hasAnswer ? (isCorrect ? "Correct" : "Incorrect") : "Not Answered"}</p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="form-grid">
                    <input
                      type="number"
                      min="0"
                      max={submission.assessment?.maxScore ?? 100}
                      value={draft.score}
                      onChange={(e) => updateDraftScore(submission._id, e.target.value)}
                      placeholder="Enter score"
                    />
                    <textarea
                      value={draft.feedback}
                      onChange={(e) => updateDraftFeedback(submission._id, e.target.value)}
                      placeholder="Optional feedback"
                    />
                    <button
                      type="button"
                      onClick={() => gradeSubmission(submission._id)}
                      disabled={gradingSubmissionId === submission._id}
                    >
                      {gradingSubmissionId === submission._id ? "Saving..." : "Save Mark"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className={`card ${isStudent ? "student-panel-card student-site-card" : ""} review-panel-container`}>
        {isStudent && <PanelTrianglesOverlay count={10} />}
        <h3>Quiz Schedule</h3>
        <div className="review-panel-scroll">
          {assessments.map((a, index) => (
            <div key={a._id} className="list-item media-list-item">
              <div className="media-thumb">
                <img
                  src={`https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=320&q=80&sig=${index}`}
                  alt="Assessment visual"
                  loading="lazy"
                />
              </div>
              <div>
                <strong>{a.title}</strong>
                <p>Questions: {a.quizQuestions?.length || 0}</p>
                <p>Due: {new Date(a.dueDate).toLocaleString()}</p>
                {canCreateQuiz && (
                  <div className="inline-form" style={{ marginTop: "8px", marginBottom: 0 }}>
                    <button type="button" onClick={() => deleteScheduledQuiz(a._id)}>Delete</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AssessmentsPage;
