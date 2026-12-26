import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  async function refreshUsers() {
    try {
      const data = await api.get('/auth/users');
      setUsers(data.users || []);
    } catch {
      // ignore if not authenticated
    }
  }

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const token = getToken();
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const data = await api.get('/auth/me');
        if (active) {
          setUser(data.user);
          await refreshUsers();
        }
      } catch {
        setToken(null);
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  async function login(email, password) {
    const data = await api.post('/auth/login', { email, password });
    setToken(data.token);
    setUser(data.user);
    await refreshUsers();
    return data.user;
  }

  async function register(payload) {
    const data = await api.post('/auth/register', payload);
    setToken(data.token);
    setUser(data.user);
    await refreshUsers();
    return data.user;
  }

  function logout() {
    setToken(null);
    setUser(null);
    setUsers([]);
  }

  return (
    <AuthContext.Provider value={{ user, users, loading, login, register, logout, refreshUsers }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
