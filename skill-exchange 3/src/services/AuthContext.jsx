import React, { createContext, useContext, useState, useEffect } from 'react';

export const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [user, setUser]       = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        try {
            const savedUser = localStorage.getItem('user');
            const loggedIn  = localStorage.getItem('loggedIn');
            if (savedUser && loggedIn === 'true') {
                const userData = JSON.parse(savedUser);
                // ✅ FIX 4: rehydrate isPremium as a plain boolean so it survives
                // JSON round-trips (the Mongoose virtual getter is lost in localStorage)
                userData.isPremium = userData.isPremiumUser === true || (userData.rating || 0) > 3;
                setUser(userData);
            }
        } catch (err) {
            console.error('❌ Error parsing saved user:', err);
            localStorage.clear();
        }
        setLoading(false);
    }, []);

    const login = async (userData) => {
        // ✅ Always stamp isPremium as a plain boolean on every login
        const enriched = {
            ...userData,
            isPremium: userData.isPremiumUser === true || (userData.rating || 0) > 3,
        };
        setUser(enriched);
        localStorage.setItem('user', JSON.stringify(enriched));
        localStorage.setItem('loggedIn', 'true');
        return true;
    };

    const googleLogin = async (userData) => {
        const enriched = {
            ...userData,
            isPremium: userData.isPremiumUser === true || (userData.rating || 0) > 3,
        };
        setUser(enriched);
        localStorage.setItem('user', JSON.stringify(enriched));
        localStorage.setItem('loggedIn', 'true');
        return true;
    };

    const logout = () => {
        setUser(null);
        localStorage.clear();
    };

    // ✅ FIX 4: updateUser re-stamps isPremium every time so it never goes stale
    const updateUser = (updatedData) => {
        const merged = { ...user, ...updatedData };
        merged.isPremium = merged.isPremiumUser === true || (merged.rating || 0) > 3;
        setUser(merged);
        localStorage.setItem('user', JSON.stringify(merged));
    };

    const value = { user, loading, login, googleLogin, logout, updateUser, isLoggedIn: !!user };

    if (loading) {
        return (
            <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                Loading...
            </div>
        );
    }

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    return useContext(AuthContext);
}