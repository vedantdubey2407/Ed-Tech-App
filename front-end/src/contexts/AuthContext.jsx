import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthChange, initialSignIn } from '../api/auth.jsx';
import { doc, onSnapshot } from 'firebase/firestore';
import { db, appId } from '../api/firebase.jsx';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let firestoreUnsubscribe = null;

    // Main Firebase Auth listener
    const authUnsubscribe = onAuthChange((userAuth) => {
      if (userAuth) {
        const userDocRef = doc(db, `/artifacts/${appId}/users/${userAuth.uid}`);

        // Listen to Firestore user document
        firestoreUnsubscribe = onSnapshot(
          userDocRef,
          (docSnap) => {
            if (docSnap.exists()) {
              setUser({
                uid: userAuth.uid,
                email: userAuth.email,
                isAnonymous: userAuth.isAnonymous,
                ...docSnap.data(),
              });
            } else {
              // Handle users without Firestore docs (e.g., anonymous)
              setUser({
                uid: userAuth.uid,
                email: userAuth.email,
                isAnonymous: userAuth.isAnonymous,
              });
            }
            setLoading(false);
          },
          (error) => {
            console.error('Error fetching user document:', error);
            setLoading(false);
          }
        );
      } else {
        // User logged out — cleanup Firestore listener
        if (firestoreUnsubscribe) firestoreUnsubscribe();
        setUser(null);
        setLoading(false);
      }
    });

    // Trigger silent sign-in if needed
    initialSignIn();

    // Cleanup on unmount
    return () => {
      if (firestoreUnsubscribe) firestoreUnsubscribe();
      authUnsubscribe();
    };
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
