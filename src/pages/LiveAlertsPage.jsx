import { useEffect, useState } from "react";
import client from "../api/client.js";
import toast from "react-hot-toast";

const LiveAlertsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("notifications");

  useEffect(() => {
    const fetchLiveAlerts = async () => {
      try {
        // Fetch notifications (deadline alerts, etc.)
        const { data: notificationsData } = await client.get("/notifications/me");
        
        // Fetch support chat messages
        try {
          const { data: chatData } = await client.get("/chats/support");
          setChatMessages(chatData.messages || []);
        } catch (chatError) {
          console.error("Failed to fetch chat messages:", chatError);
          setChatMessages([]);
        }
        
        // Filter for unread and recent notifications (live alerts)
        const liveAlerts = (notificationsData || []).filter(notification => {
          const createdAt = new Date(notification.createdAt);
          const now = new Date();
          const hoursDiff = (now - createdAt) / (1000 * 60 * 60);
          // Show notifications from last 24 hours as "live alerts"
          return hoursDiff <= 24 || !notification.isRead;
        });
        
        setNotifications(liveAlerts);
      } catch (error) {
        console.error("Failed to load live alerts:", error);
        toast.error("Failed to load live alerts");
      } finally {
        setLoading(false);
      }
    };

    fetchLiveAlerts();
    
    // Set up polling for real-time updates
    const interval = setInterval(fetchLiveAlerts, 30000); // Refresh every 30 seconds
    
    return () => clearInterval(interval);
  }, []);

  const handleMarkAsRead = async (id) => {
    try {
      await client.put(`/notifications/${id}/read`);
      setNotifications(prev => 
        prev.map(n => n._id === id ? { ...n, isRead: true } : n)
      );
      toast.success("Notification marked as read");
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      for (const notification of notifications.filter(n => !n.isRead)) {
        await client.put(`/notifications/${notification._id}/read`);
      }
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      toast.success("All notifications marked as read");
    } catch (error) {
      console.error("Failed to mark all as read:", error);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <h3>Live Alerts</h3>
        <p>Loading live alerts...</p>
      </div>
    );
  }

  return (
    <div className="student-site-shell">
      <section className="student-site-hero">
        <p className="student-site-eyebrow">Notifications</p>
        <h2>Live Alerts</h2>
        <p>Real-time messages and notifications from your teachers and instructors.</p>
      </section>

      {/* Tab Navigation */}
      <div className="card">
        <div className="student-section-head">
          <button 
            className={`tab-button ${activeTab === 'notifications' ? 'active' : ''}`}
            onClick={() => setActiveTab('notifications')}
          >
            Notifications ({notifications.length})
          </button>
          <button 
            className={`tab-button ${activeTab === 'messages' ? 'active' : ''}`}
            onClick={() => setActiveTab('messages')}
          >
            Chat Messages ({chatMessages.length})
          </button>
        </div>
      </div>

      {/* Notifications Tab */}
      {activeTab === 'notifications' && (
        <div className="card">
          <div className="student-section-head">
            <h3>Recent Notifications</h3>
            {notifications.some(n => !n.isRead) && (
              <button type="button" onClick={handleMarkAllAsRead}>
                Mark All as Read
              </button>
            )}
          </div>
          
          {notifications.length === 0 ? (
            <p>No live alerts at the moment. You're all caught up!</p>
          ) : (
            <div className="list">
              {notifications.map((item) => (
                <div 
                  key={item._id} 
                  className={`list-item student-site-list-item ${!item.isRead ? 'unread' : ''}`}
                >
                  <div className="alert-indicator">
                    {!item.isRead && <span className="unread-dot"></span>}
                  </div>
                  <div className="alert-content">
                    <strong>{item.title}</strong>
                    <p>{item.message}</p>
                    <small>
                      {item.type === 'deadline' && '⏰ '}
                      {item.type === 'report' && '📊 '}
                      {new Date(item.createdAt).toLocaleString()}
                    </small>
                  </div>
                  {!item.isRead && (
                    <button 
                      type="button" 
                      className="btn-small"
                      onClick={() => handleMarkAsRead(item._id)}
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Chat Messages Tab */}
      {activeTab === 'messages' && (
        <div className="card">
          <div className="student-section-head">
            <h3>Support Chat Messages</h3>
          </div>
          
          {chatMessages.length === 0 ? (
            <p>No chat messages yet. Start a conversation with your instructor!</p>
          ) : (
            <div className="list">
              {chatMessages.map((message) => (
                <div 
                  key={message._id} 
                  className={`list-item student-site-list-item chat-message ${
                    message.sender?.role === 'instructor' ? 'from-instructor' : 'from-student'
                  }`}
                >
                  <div className="chat-sender">
                    <strong>{message.sender?.name || 'Unknown'}</strong>
                    <span className="sender-role">
                      ({message.sender?.role === 'instructor' ? 'Instructor' : 'You'})
                    </span>
                  </div>
                  <p className="chat-text">{message.text}</p>
                  <small>{new Date(message.createdAt).toLocaleString()}</small>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Live Alerts Summary */}
      <section className="student-kpi-grid">
        <article className="student-kpi-card">
          <span>Unread Notifications</span>
          <strong>{notifications.filter(n => !n.isRead).length}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Total Alerts (24h)</span>
          <strong>{notifications.length}</strong>
        </article>
        <article className="student-kpi-card">
          <span>Chat Messages</span>
          <strong>{chatMessages.length}</strong>
        </article>
      </section>
    </div>
  );
};

export default LiveAlertsPage;
