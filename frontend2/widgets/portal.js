import { createApp, h } from 'vue';
import ProfileCard from './ProfileCard.vue';
import LightRays from './LightRays.vue';

let backgroundApp;
let peopleApp;
let themeObserver;

function unmount() {
  themeObserver?.disconnect();
  peopleApp?.unmount();
  backgroundApp?.unmount();
  themeObserver = peopleApp = backgroundApp = null;
}

function mount({ people, onContact }) {
  const background = document.querySelector('#workspace-rays');
  const container = document.querySelector('#team-cards');
  if (!background || !container) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  backgroundApp = createApp({
    render: () => h(LightRays, {
      raysOrigin: 'top-center',
      raysColor: '#5abf4a',
      raysSpeed: reduced ? 0 : 0.5,
      lightSpread: 1,
      rayLength: 3,
      glow: 0.6,
      haze: 0.5,
      followMouse: false,
      mouseInfluence: 0.1,
      rayDensity: 1.6,
      tilt: 0,
      raySharpness: 0.5,
      atmosphere: 0.7,
      intensity: 1,
      fadeDistance: 1,
      saturation: 1,
      noiseAmount: 0,
      distortion: 0.12,
      pulsating: false,
      cursorShadow: false,
      clickPulse: false,
      intro: !reduced,
      lightMode: true
    })
  });
  backgroundApp.mount(background);

  function showPeople() {
    peopleApp?.unmount();
    const theme = document.documentElement.dataset.theme;

    peopleApp = createApp({
      render: () => people.map(person => h(ProfileCard, {
        key: person.id,
        name: person.name,
        title: person.job,
        handle: person.email.split('@')[0],
        status: person.department,
        contactText: 'Связаться',
        avatarUrl: person.avatar || '',
        miniAvatarUrl: 'photos/wampus.webp',
        holo: 0.8,
        glare: 0.5,
        tiltStrength: 12,
        parallax: 8,
        radius: 16,
        enableTilt: !reduced,
        enableMobileTilt: false,
        intro: !reduced,
        showUserInfo: true,
        theme,
        onContactClick: () => onContact(person)
      }))
    });
    peopleApp.mount(container);
  }

  showPeople();
  themeObserver = new MutationObserver(showPeople);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });
}

window.portalWidgets = { mount, unmount };