import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { 
  getFirestore,
  doc, 
  getDocFromServer, 
  collection, 
  addDoc, 
  serverTimestamp, 
  query, 
  where, 
  onSnapshot, 
  getDocs, 
  updateDoc, 
  setDoc,
  getDoc
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Use standard Firestore initialization to let the SDK choose the best connection for the environment
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const logout = () => signOut(auth);

export { onAuthStateChanged, collection, addDoc, serverTimestamp, query, where, onSnapshot, getDocs, updateDoc, doc, setDoc, getDoc, getDocFromServer };
export type { User };

// Mandatory connection test
(async () => {
  try {
    const testDoc = doc(db, 'test', 'connection');
    // Using getDoc instead of getDocFromServer to be more resilient during initial load
    // but the system asked for getDocFromServer in the system instructions.
    // I will stick to getDocFromServer but wrap it carefully.
    await getDocFromServer(testDoc);
    console.log("Firebase connection established.");
  } catch (error: any) {
    if (error?.code === 'unavailable' || error?.message?.includes('the client is offline')) {
      console.warn("Firebase connection unreachable. The app will work in offline mode.");
    } else {
      console.error("Firebase test failed:", error.message);
    }
  }
})();
