import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(() => new Set());
  const navigate = useNavigate();
  const location = useLocation();

  const loadSaved = useCallback(async () => {
    try { const r = await api.get('/api/me/saved'); setSaved(new Set(r.ids)); } catch { setSaved(new Set()); }
  }, []);

  useEffect(() => {
    let alive = true;
    api.get('/api/auth/me')
      .then((r) => { if (alive) { setUser(r.user); loadSaved(); } })
      .catch(() => {})
      .finally(() => alive && setReady(true));
    return () => { alive = false; };
  }, [loadSaved]);

  const login = useCallback(async (email, password) => { const r = await api.post('/api/auth/login', { email, password }); setUser(r.user); loadSaved(); return r.user; }, [loadSaved]);
  const register = useCallback(async (body) => { const r = await api.post('/api/auth/register', body); setUser(r.user); setSaved(new Set()); return r.user; }, []);
  const logout = useCallback(async () => { await api.post('/api/auth/logout').catch(() => {}); setUser(null); setSaved(new Set()); }, []);

  // Returns true if the state changed, false if the visitor had to be sent to sign in.
  const toggleSave = useCallback(async (propertyId) => {
    if (!user) { navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}&reason=save`); return false; }
    const was = saved.has(propertyId);
    setSaved((s) => { const n = new Set(s); was ? n.delete(propertyId) : n.add(propertyId); return n; }); // optimistic
    try { was ? await api.del(`/api/me/saved/${propertyId}`) : await api.put(`/api/me/saved/${propertyId}`); return true; }
    catch { setSaved((s) => { const n = new Set(s); was ? n.add(propertyId) : n.delete(propertyId); return n; }); return false; }
  }, [user, saved, navigate, location]);

  const value = useMemo(() => ({ user, ready, saved, login, register, logout, toggleSave, setUser, loadSaved }), [user, ready, saved, login, register, logout, toggleSave, loadSaved]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
