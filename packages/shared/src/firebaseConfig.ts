const env = import.meta.env

/** From .env.local, see backend/README.md. null when it is not filled in. */
export const firebaseConfig =
  env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_DATABASE_URL
    ? {
        apiKey: env.VITE_FIREBASE_API_KEY as string,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string,
        databaseURL: env.VITE_FIREBASE_DATABASE_URL as string,
        projectId: env.VITE_FIREBASE_PROJECT_ID as string,
        appId: env.VITE_FIREBASE_APP_ID as string,
      }
    : null
