
// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, enableIndexedDbPersistence } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Your web app's Firebase configuration
// NOTE: This is a sample configuration for a test environment.
// For production, you should use environment variables.
const firebaseConfig = {
  "projectId": "clininext",
  "appId": "1:264866650700:web:0636204acc81661c7c72e9",
  "storageBucket": "clininext.appspot.com",
  "apiKey": "AIzaSyCs6E9v_rm_WlMNtJlMjyytY9wC_uS3W_Q",
  "authDomain": "clininext.firebaseapp.com",
  "messagingSenderId": "264866650700"
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app, "backups")
const auth = getAuth(app);

// Enable offline persistence
enableIndexedDbPersistence(db)
  .catch((err) => {
    if (err.code == 'failed-precondition') {
      // Multiple tabs open, persistence can only be enabled
      // in one tab at a time.
      console.warn('Firestore persistence failed: Multiple tabs open.');
    } else if (err.code == 'unimplemented') {
      // The current browser does not support all of the
      // features required to enable persistence
      console.warn('Firestore persistence not available in this browser.');
    }
  });


export { db, auth, app };
