export const THEME_KEY = 'theme';
export const themeScript = `(()=>{const d=document.documentElement;d.classList.add('js');try{if(localStorage.getItem('${THEME_KEY}')==='dark')d.dataset.theme='dark'}catch{}})()`;
