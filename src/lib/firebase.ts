import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, initializeFirestore } from 'firebase/firestore';
import config from '../../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(config) : getApps()[0];

const cfg = config as Record<string, string | undefined>;

export const db = cfg.firestoreDatabaseId
  ? initializeFirestore(app, {}, cfg.firestoreDatabaseId)
  : getFirestore(app);

export default app;
