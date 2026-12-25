import { useEffect, useState } from "react";
import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";

// Public web config: it ships in the browser bundle and is not a secret.
const app = initializeApp({
  apiKey: "AIzaSyC_l1IM0Msa3yBGSfVy_uYCwbV2QGsRISI",
  authDomain: "prediction-league-4893a.firebaseapp.com",
  projectId: "prediction-league-4893a",
  storageBucket: "prediction-league-4893a.firebasestorage.app",
  messagingSenderId: "509221244825",
  appId: "1:509221244825:web:f7406a96e929e6087c4d08",
});

export const auth = getAuth(app);

// undefined while Firebase restores the session, null when signed out.
export function useUser() {
  const [user, setUser] = useState(auth.currentUser || undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
}

export const signInWithGoogle = () =>
  signInWithPopup(auth, new GoogleAuthProvider());

export const logout = () => signOut(auth);
