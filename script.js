```javascript
'use strict';

/* =====================================
   ELECTROVA — MAIN INTERACTIONS
===================================== */

document.addEventListener('DOMContentLoaded', () => {

  const menuToggle = document.getElementById('menuToggle');
  const mainNav = document.getElementById('mainNav');
  const header = document.getElementById('header');
  const yearElement = document.getElementById('year');

  /* Current year */

  if (yearElement) {
    yearElement.textContent = String(new Date().getFullYear());
  }

  /* Mobile navigation */

  function closeMenu() {
    if (!menuToggle || !mainNav) return;

    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'فتح القائمة');
    mainNav.classList.remove('open');
  }

  function toggleMenu() {
    if (!menuToggle || !mainNav) return;

    const isOpen =
      menuToggle.getAttribute('aria-expanded') === 'true';

    menuToggle.setAttribute(
      'aria-expanded',
      String(!isOpen)
    );

    menuToggle.setAttribute(
      'aria-label',
      isOpen ? 'فتح القائمة' : 'إغلاق القائمة'
    );

    mainNav.classList.toggle('open', !isOpen);
  }

  if (menuToggle && mainNav) {

    menuToggle.addEventListener('click', toggleMenu);

    mainNav.querySelectorAll('a[href^="#"]').forEach(link => {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeMenu();
      }
    });

    document.addEventListener('click', event => {
      if (
        mainNav.classList.contains('open') &&
        !mainNav.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        closeMenu();
      }
    });

  }

  /* Header scroll state */

  if (header) {

    let ticking = false;

    function updateHeader() {
      header.classList.toggle(
        'scrolled',
        window.scrollY > 30
      );

      ticking = false;
    }

    window.addEventListener('scroll', () => {

      if (!ticking) {
        window.requestAnimationFrame(updateHeader);
        ticking = true;
      }

    }, { passive: true });

    updateHeader();

  }

  /* Close mobile menu when viewport expands */

  window.addEventListener('resize', () => {
    if (window.innerWidth > 760) {
      closeMenu();
    }
  });

});
```
