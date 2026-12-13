export type Theme = 'light' | 'dark';

/** Where the chosen theme is saved in the browser (localStorage) */
export const THEME_STORAGE_KEY = 'preferred-theme';

/**
 * Runs in <head> before the page is painted, so a saved dark choice never flashes light first.
 * Light is the default: the system setting is not followed (owner, 2026-12-14).
 */
export const THEME_SCRIPT = `try{if(localStorage.getItem('${THEME_STORAGE_KEY}')==='dark'){document.documentElement.classList.add('dark')}}catch(e){}`;
