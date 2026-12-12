import { useEffect, useState } from 'react';
import * as authService from '../services/authService';
import { AuthContext } from './authContextObject';

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        authService
        .getSession()
        .then((res) => setUser(res.data.user || null))
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
    }, []);

    const login = async (username, password) => {
        const res = await authService.login(username, password);
        setUser(res. data);
        return res.data;
    }

    const register = async (formData) => {
        const res = await authService.register(formData);
        setUser(res.data);
        return res.data;
    };

    const logout = async () => {
        await authService.logout();
        setUser(null);
    };

    const refreshSession = async() => {
        const res = await authService.getSession();
        setUser(res.data.user || null);
        return res.data.user;
    };

    return (
        <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refreshSession }}>
        {children}
        </AuthContext.Provider>
    );
}