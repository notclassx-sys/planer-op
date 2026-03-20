// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAdD3UPIkOCX7qRHyRHIzSH6JcUvSFTnck",
  authDomain: "ballverr-7f4d5.firebaseapp.com",
  projectId: "ballverr-7f4d5",
  storageBucket: "ballverr-7f4d5.firebasestorage.app",
  messagingSenderId: "197580803956",
  appId: "1:197580803956:web:6158ebd33db2f604f6e621",
  measurementId: "G-MNGWH7WC76"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export { db, auth, googleProvider };
