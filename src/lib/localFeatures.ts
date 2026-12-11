/**
 * Portfolio, track record and "your size" need the local database and have no
 * sign-in yet, so they exist only off the live site (CALCULATIONS §11, §12).
 * Safe in client code: Next.js inlines NODE_ENV at build time.
 */
export const LOCAL_FEATURES = process.env.NODE_ENV !== 'production';
