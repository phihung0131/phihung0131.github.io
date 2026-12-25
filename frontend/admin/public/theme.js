// Runs before the first paint, so the page never shows the wrong theme for a moment.
// A separate file, because the content security policy forbids inline scripts.
document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light';
