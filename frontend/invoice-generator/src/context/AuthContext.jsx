import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import axiosInstance from '../utils/axiosinstance';
import { API_PATHS } from '../utils/apiPaths';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};

const clearStoredAuth = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
};

const toUserObject = (data = {}) => ({
    _id: data._id || data.id,
    name: data.name,
    email: data.email,
    businessName: data.businessName || '',
    businessAddress: data.businessAddress || '',
    address: data.address || '',
    phone: data.phone || '',
    ...(data.plan ? { plan: data.plan } : {}),
});

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [shouldRedirectAfterLogout, setShouldRedirectAfterLogout] = useState(false);
    const didValidateSession = useRef(false);

    const checkAuthStatus = useCallback(async () => {
        const token = localStorage.getItem('token');
        const storedUser = localStorage.getItem('user');

        if (!token || !storedUser) {
            if (token || storedUser) clearStoredAuth();
            setUser(null);
            setIsAuthenticated(false);
            setLoading(false);
            return;
        }

        let parsedUser;
        try {
            parsedUser = JSON.parse(storedUser);
        } catch {
            clearStoredAuth();
            setUser(null);
            setIsAuthenticated(false);
            setLoading(false);
            return;
        }

        // Make the cached session usable immediately, then validate the token.
        setUser(parsedUser);
        setIsAuthenticated(true);

        try {
            const resp = await axiosInstance.get(`/${API_PATHS.AUTH.GET_PROFILE}`, {
                skipAuthRedirect: true,
                headers: { Authorization: `Bearer ${token}` },
            });
            const freshUser = { ...parsedUser, ...toUserObject(resp.data || {}) };
            localStorage.setItem('user', JSON.stringify(freshUser));
            setUser(freshUser);
            setIsAuthenticated(true);
        } catch (error) {
            // Only clear on an actual server rejection; a network outage keeps
            // the cached session rather than signing the user out unexpectedly.
            if (error?.response) {
                clearStoredAuth();
                setUser(null);
                setIsAuthenticated(false);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (didValidateSession.current) return;
        didValidateSession.current = true;
        checkAuthStatus();
    }, [checkAuthStatus]);

    // Handle logout redirect
    useEffect(() => {
        if (shouldRedirectAfterLogout && !isAuthenticated) {
            setShouldRedirectAfterLogout(false);
            window.location.replace('/');
        }
    }, [shouldRedirectAfterLogout, isAuthenticated]);

    const login = async (userData, token) => {
        const normalizedUser = toUserObject(userData || {});
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(normalizedUser));
        setUser(normalizedUser);
        setIsAuthenticated(true);
    };

    const logout = () => {
        clearStoredAuth();
        setUser(null);
        setIsAuthenticated(false);
        setShouldRedirectAfterLogout(true);
    };

    const updateUser = (updatedUser) => {
        const newUserData = { ...user, ...updatedUser };
        localStorage.setItem('user', JSON.stringify(newUserData));
        setUser(newUserData);
    }

    const isProfileComplete = () => {
        if (!user) return false;
        return !!(user.businessName && user.businessAddress && user.address && user.phone);
    }

    const value = { user, loading, login, logout, updateUser, isAuthenticated, checkAuthStatus, isProfileComplete };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};
