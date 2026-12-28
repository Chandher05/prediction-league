import { useEffect, useState } from "react";
import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  inMemoryPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  updateCurrentUser,
} from "firebase/auth";

// Public web config: it ships in the browser bundle and is not a secret.
const firebaseConfig = {
  apiKey: "AIzaSyC_l1IM0Msa3yBGSfVy_uYCwbV2QGsRISI",
  authDomain: "prediction-league-4893a.firebaseapp.com",
  projectId: "prediction-league-4893a",
  storageBucket: "prediction-league-4893a.firebasestorage.app",
  messagingSenderId: "509221244825",
  appId: "1:509221244825:web:f7406a96e929e6087c4d08",
};

// getAuth() would make phones and Safari wait for a script from apis.google.com
// before restoring a session. Only the login screen needs it, so it has its own instance.
export const auth = initializeAuth(initializeApp(firebaseConfig), {
  persistence: [
    indexedDBLocalPersistence,
    browserLocalPersistence,
    browserSessionPersistence,
  ],
});

let popupAuth;
// Called when the login screen opens: Safari blocks the Google window if the
// script only starts loading on the click.
export const prepareSignIn = () => {
  popupAuth =
    popupAuth ||
    initializeAuth(initializeApp(firebaseConfig, "sign-in"), {
      persistence: inMemoryPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  return popupAuth;
};

// undefined while Firebase restores the session, null when signed out.
export function useUser() {
  const [user, setUser] = useState(auth.currentUser || undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
}

export const signInWithGoogle = async () => {
  const { user } = await signInWithPopup(prepareSignIn(), new GoogleAuthProvider());
  await updateCurrentUser(auth, user);
};

export const logout = () => signOut(auth);
