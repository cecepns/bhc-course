import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { API_ENDPOINTS } from '@/utils/endpoints';
import { requestGet, requestPost } from '@/utils/request';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('ahe_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('ahe_token')));

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('ahe_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await requestGet(API_ENDPOINTS.AUTH.PROFILE);
      if (res?.data) {
        setUser(res.data);
        localStorage.setItem('ahe_user', JSON.stringify(res.data));
      }
    } catch {
      localStorage.removeItem('ahe_token');
      localStorage.removeItem('ahe_user');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (username, password) => {
    const res = await requestPost(API_ENDPOINTS.AUTH.LOGIN, { username, password });
    const { token, user: loggedUser } = res.data;
    localStorage.setItem('ahe_token', token);
    localStorage.setItem('ahe_user', JSON.stringify(loggedUser));
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async (payload) => {
    const res = await requestPost(API_ENDPOINTS.AUTH.REGISTER, payload);
    const { token, user: newUser, requiresApproval } = res.data || {};
    if (token && newUser) {
      localStorage.setItem('ahe_token', token);
      localStorage.setItem('ahe_user', JSON.stringify(newUser));
      setUser(newUser);
    }
    return {
      user: newUser,
      requiresApproval: Boolean(requiresApproval),
      message: res.message,
    };
  };

  const logout = () => {
    localStorage.removeItem('ahe_token');
    localStorage.removeItem('ahe_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
