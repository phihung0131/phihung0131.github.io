/**
 * Runs before the first paint, so a visitor who chose the dark theme never sees a light flash.
 * It is inline, and astro.config.ts adds its hash to the content security policy.
 * The `js` class lets CSS hide controls that need JavaScript.
 */
export const THEME_KEY = 'theme';
export const themeScript = `(()=>{const d=document.documentElement;d.classList.add('js');try{if(localStorage.getItem('${THEME_KEY}')==='dark')d.dataset.theme='dark'}catch{}})()`;
