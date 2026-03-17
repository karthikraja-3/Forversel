import { useEffect, useMemo, useRef, useState } from "react";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { connectSocket, getSocket } from "../api/socket.js";

const ChatBox = ({ mode = "support", courseId = "", studentId = "", title = "Chat" }) => {
  const { auth } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [typingBy, setTypingBy] = useState("");
  const messagesRef = useRef(null);

  const isReady = useMemo(() => {
    if (mode === "support") return true;
    if (!courseId) return false;
    if (auth.user?.role === "student") return true;
    return Boolean(studentId);
  }, [auth.user?.role, courseId, mode, studentId]);

  const endpoint = useMemo(() => {
    if (mode === "support") {
      if (auth.user?.role === "instructor" && studentId) return `/chats/support?studentId=${studentId}`;
      return "/chats/support";
    }
    if (!courseId) return "";
    if ((auth.user?.role === "teacher" || auth.user?.role === "instructor") && studentId) {
      return `/chats/course/${courseId}?studentId=${studentId}`;
    }
    return `/chats/course/${courseId}`;
  }, [auth.user?.role, courseId, mode, studentId]);

  const roomPayload = useMemo(
    () => ({
      scope: mode,
      courseId,
      studentId:
        (auth.user?.role === "teacher" || auth.user?.role === "instructor") && studentId
          ? studentId
          : undefined,
    }),
    [auth.user?.role, courseId, mode, studentId]
  );

  const loadMessages = async () => {
    if (!isReady || !endpoint) return;
    setLoading(true);
    try {
      const { data } = await client.get(endpoint);
      setMessages(data.messages || []);
      setError("");
    } catch (loadError) {
      setError(loadError.response?.data?.message || "Unable to load chat");
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isReady || !auth?.token) return undefined;
    const socket = connectSocket(auth.token);
    if (!socket) return undefined;
    socket.emit("chat:join", roomPayload);

    const onMessage = ({ message, context }) => {
      const mineStudentId = auth.user?.role === "student" ? auth.user?.id : studentId;
      const contextMatch =
        context?.scope === mode &&
        (mode !== "course" || String(context?.courseId || "") === String(courseId || "")) &&
        (mode !== "support" || !mineStudentId || String(context?.studentId || "") === String(mineStudentId || "")) &&
        (mode !== "course" || !mineStudentId || String(context?.studentId || "") === String(mineStudentId || ""));
      if (!contextMatch) return;
      setMessages((prev) => (prev.some((item) => item._id === message._id) ? prev : [...prev, message]));
    };

    const onTyping = (event) => {
      const mineStudentId = auth.user?.role === "student" ? auth.user?.id : studentId;
      const contextMatch =
        event?.scope === mode &&
        (mode !== "course" || String(event?.courseId || "") === String(courseId || "")) &&
        (!mineStudentId || String(event?.studentId || "") === String(mineStudentId || ""));
      if (!contextMatch) return;
      if (!event.isTyping) {
        setTypingBy("");
        return;
      }
      if (event.userId === auth.user?.id) return;
      setTypingBy(event.userName || "User");
    };

    loadMessages();
    socket.on("chat:message", onMessage);
    socket.on("chat:typing", onTyping);
    return () => {
      socket.off("chat:message", onMessage);
      socket.off("chat:typing", onTyping);
    };
  }, [auth?.token, auth.user?.id, auth.user?.role, courseId, endpoint, isReady, mode, roomPayload, studentId]);

  const emitTyping = (isTyping) => {
    const socket = getSocket();
    if (!socket || !isReady) return;
    socket.emit("chat:typing", {
      ...roomPayload,
      isTyping,
    });
  };

  useEffect(() => {
    if (!messagesRef.current) return;
    messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (!typingBy) return undefined;
    const timer = setTimeout(() => setTypingBy(""), 2000);
    return () => clearTimeout(timer);
  }, [typingBy]);

  const send = async (e) => {
    e.preventDefault();
    const nextText = text.trim();
    if (!nextText || !isReady) return;
    try {
      const payload = { text: nextText };
      if ((auth.user?.role === "teacher" || auth.user?.role === "instructor") && studentId) {
        payload.studentId = studentId;
      }
      const postUrl = mode === "support" ? "/chats/support" : `/chats/course/${courseId}`;
      const { data } = await client.post(postUrl, payload);
      setMessages((prev) => (prev.some((item) => item._id === data._id) ? prev : [...prev, data]));
      setText("");
      emitTyping(false);
      setError("");
    } catch (sendError) {
      setError(sendError.response?.data?.message || "Unable to send message");
    }
  };

  if (!isReady) {
    return (
      <div className="chatbox">
        <h4>{title}</h4>
        <p>Select required context to start chat.</p>
      </div>
    );
  }

  return (
    <div className="chatbox">
      <div className="chatbox-head">
        <h4>{title}</h4>
        <small className="chat-live-badge">Live</small>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="chatbox-messages" ref={messagesRef}>
        {loading && <p>Loading chat...</p>}
        {!loading && messages.length === 0 && <p>No messages yet. Start the conversation.</p>}
        {messages.map((message) => {
          const mine = message.sender?._id === auth.user?.id;
          return (
            <div key={message._id} className={`chat-bubble ${mine ? "chat-bubble-me" : "chat-bubble-other"}`}>
              <small>{message.sender?.name || "User"} ({message.sender?.role || "member"})</small>
              <p>{message.text}</p>
              <small>{new Date(message.createdAt).toLocaleString()}</small>
            </div>
          );
        })}
      </div>
      {typingBy && <p className="chat-typing">{typingBy} is typing...</p>}
      <form onSubmit={send} className="chatbox-form">
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            emitTyping(Boolean(e.target.value.trim()));
          }}
          onBlur={() => emitTyping(false)}
          placeholder="Type your doubt or instruction..."
          rows={2}
        />
        <button type="submit">Send</button>
      </form>
    </div>
  );
};

export default ChatBox;
