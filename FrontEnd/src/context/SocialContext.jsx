import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../utils/api";

const SocialContext = createContext(null);

export const SocialProvider = ({ children }) => {
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);

  const refreshCounts = useCallback(async () => {
    if (!localStorage.getItem("token")) return;
    try {
      const [notifications, conversations] = await Promise.all([
        api.get("/notifications/unread"),
        api.get("/messages"),
      ]);
      setUnreadNotifications(notifications.data.count || 0);
      setUnreadMessages(
        (conversations.data || []).reduce((sum, c) => sum + (c.unread || 0), 0),
      );
    } catch {
      // Auth failures are handled by the API interceptor.
    }
  }, []);

  useEffect(() => {
    refreshCounts();
    const timer = setInterval(refreshCounts, 30000);
    return () => clearInterval(timer);
  }, [refreshCounts]);

  const bump = useCallback(() => {
    setRefreshKey((key) => key + 1);
    refreshCounts();
  }, [refreshCounts]);

  return (
    <SocialContext.Provider
      value={{
        unreadNotifications,
        unreadMessages,
        refreshCounts,
        refreshKey,
        bump,
      }}
    >
      {children}
    </SocialContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSocial = () => {
  const context = useContext(SocialContext);
  if (!context) throw new Error("useSocial must be used within SocialProvider");
  return context;
};
