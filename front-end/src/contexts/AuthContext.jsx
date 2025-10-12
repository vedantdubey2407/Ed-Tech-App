import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthChange, initialSignIn } from '../api/auth.jsx';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, appId } from '../api/firebase.jsx';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // The onAuthChange listener returns its own cleanup function.
        const authUnsubscribe = onAuthChange((userAuth) => {
            if (userAuth) {
                const userDocRef = doc(db, `/artifacts/${appId}/users/${userAuth.uid}`);
                
                // onSnapshot also returns its own cleanup function.
                const firestoreUnsubscribe = onSnapshot(userDocRef, (docSnap) => {
                    if (docSnap.exists()) {
                        setUser({
                            uid: userAuth.uid,
                            email: userAuth.email,
                            isAnonymous: userAuth.isAnonymous,
                            ...docSnap.data()
                        });
                    } else {
                        // This handles anonymous users who don't have a doc.
                        setUser({
                            uid: userAuth.uid,
                            email: userAuth.email,
                            isAnonymous: userAuth.isAnonymous,
                        });
                    }
                    setLoading(false);
                });

                // --- THIS IS PART OF THE FIX ---
                // This will be called when the user logs out, cleaning up the Firestore listener.
                return firestoreUnsubscribe;
            } else {
                // User is logged out
                setUser(null);
                setLoading(false);
            }
        });
        
        initialSignIn();
        
        // --- THIS IS THE OTHER PART OF THE FIX ---
        // This will be called only when the entire app unmounts, cleaning up the main auth listener.
        return () => authUnsubscribe();
    }, []);

    const value = { user, loading };

    return (
        <AuthContext.Provider value={value}>
            {!loading && children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

