import './app.css';
import './lib/theme'; // mavzuni darhol qo'llaydi
import App from './App.svelte';

const app = new App({ target: document.getElementById('app')! });

// PWA service worker (faqat prod build'da fayl mavjud bo'ladi)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* dev'da bo'lmasligi normal */ });
  });
}

export default app;
