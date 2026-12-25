export const THEME_KEY = 'portfolio-theme';
export const LOCALE_KEY = 'portfolio-locale';
export const themeScript = `(()=>{const d=document.documentElement;d.classList.add('js');try{if(localStorage.getItem('${THEME_KEY}')==='dark')d.dataset.theme='dark'}catch{}})()`;
