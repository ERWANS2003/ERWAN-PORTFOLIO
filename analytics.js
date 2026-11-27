/* ===================================
   STATISTIQUES DE VISITE
   Envoie les visites et les clics utiles à l'API du portfolio (Vercel + Neon).
   Sans cookie ni stockage local : le serveur calcule une empreinte anonyme
   qui change chaque jour, et n'enregistre jamais l'adresse IP.
   Tableau de bord privé : https://erwan-portfolio-api.vercel.app

   Google Analytics 4 reste possible en renseignant GA_MEASUREMENT_ID
   (format G-XXXXXXXXXX). Tant qu'il est vide, aucun script Google n'est chargé.
   =================================== */

(function () {
    'use strict';

    const API = 'https://erwan-portfolio-api.vercel.app/api/track';
    const GA_MEASUREMENT_ID = '';

    // Pas de statistiques pendant le développement local (sauf ?track=1)
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    const enabled = !local || new URLSearchParams(location.search).has('track');

    const send = (payload) => {
        if (!enabled) return;
        const body = JSON.stringify({
            path: location.pathname.replace(/\/index\.html$/, '/'),
            lang: navigator.language,
            screen: window.innerWidth,
            ...payload,
        });
        // text/plain évite la requête de pré-vérification CORS ; sendBeacon survit à la fermeture de l'onglet
        const blob = new Blob([body], { type: 'text/plain' });
        if (!(navigator.sendBeacon && navigator.sendBeacon(API, blob))) {
            fetch(API, { method: 'POST', body, headers: { 'Content-Type': 'text/plain' }, keepalive: true, mode: 'cors' }).catch(() => {});
        }
    };

    // Google Analytics 4 (facultatif)
    let gtag = () => {};
    if (/^G-[A-Z0-9]+$/.test(GA_MEASUREMENT_ID)) {
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
        document.head.appendChild(script);
        window.dataLayer = window.dataLayer || [];
        gtag = function () { window.dataLayer.push(arguments); };
        gtag('js', new Date());
        gtag('config', GA_MEASUREMENT_ID);
    }

    const track = (kind, label) => {
        send({ kind, label });
        if (kind === 'click') gtag('event', 'clic', { cible: label });
    };
    window.eoTrack = track;

    // Visite
    send({ kind: 'view', referrer: document.referrer });

    // Temps de lecture : envoyé quand l'onglet est masqué ou fermé (une seule fois par visite)
    const start = performance.now();
    let hiddenFor = 0;
    let hiddenAt = null;
    let sent = false;
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
            hiddenAt = performance.now();
            if (!sent) {
                sent = true;
                send({ kind: 'leave', duration: Math.round((performance.now() - start - hiddenFor) / 1000) });
            }
        } else if (hiddenAt) {
            hiddenFor += performance.now() - hiddenAt;
            hiddenAt = null;
        }
    });

    // Clics utiles : CV, projets, réseaux, contact, certifications
    document.addEventListener('click', (event) => {
        const link = event.target.closest('a[href]');
        if (!link) return;
        const href = link.getAttribute('href');

        if (href.includes('CV Erwan OUBDA') || href.includes('CV%20Erwan')) {
            track('click', 'Téléchargement du CV');
        } else if (href.includes('whoami-montage')) {
            track('click', 'Portfolio montage');
        } else if (link.closest('.t-project')) {
            track('click', `Projet : ${link.closest('.t-project').querySelector('h3')?.textContent.trim()}`);
        } else if (href.includes('coursera.org/verify')) {
            const title = link.closest('.t-cert')?.querySelector('h3')?.textContent.trim();
            track('click', `Certificat : ${title || 'Coursera'}`);
        } else if (href.startsWith('mailto:')) {
            track('click', 'E-mail');
        } else if (href.startsWith('tel:')) {
            track('click', 'Téléphone');
        } else if (/github\.com/.test(href)) {
            track('click', 'GitHub');
        } else if (/linkedin\.com/.test(href)) {
            track('click', 'LinkedIn');
        }
    });

    document.addEventListener('click', (event) => {
        const copy = event.target.closest('[data-copy]');
        if (copy) track('click', `Copie : ${copy.dataset.copy.includes('@') ? 'e-mail' : 'Discord'}`);
    });
})();
