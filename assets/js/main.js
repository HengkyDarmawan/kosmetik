/* ============================================================
   LUMIÈRE STUDIO — main.js
   Behavior & logic only. Zero content data in this file.
   ============================================================

   TABLE OF CONTENTS
   01. Utilities
   02. Theme (Dark Mode Toggle)
   03. Header — Scroll State & Sticky Behavior
   04. Mobile Navigation
   05. Portfolio Filter
   06. Portfolio Load More
   07. Contact Form Validation & Submission
   08. Newsletter Form
   09. Scroll Animations (Intersection Observer)
   10. Marquee Pause on Hover (accessible)
   11. Announcement Bar Dismiss
   12. Smooth Anchor Scroll
   13. Active Nav Link
   14. Init

   ============================================================ */


/* ============================================================
   01. UTILITIES
   ============================================================ */

const $ = (selector, scope = document) => scope.querySelector(selector);
const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

/**
 * Debounce — limits how often a function fires
 */
function debounce(fn, delay = 150) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Store a value in localStorage with a try/catch fallback
 */
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch (_) {}
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}

/**
 * Announce a message to screen readers via an aria-live region
 */
function announce(message, politeness = 'polite') {
  let region = $('#ls-announcer');
  if (!region) {
    region = document.createElement('div');
    region.id = 'ls-announcer';
    region.setAttribute('aria-live', politeness);
    region.setAttribute('aria-atomic', 'true');
    region.className = 'visually-hidden';
    document.body.appendChild(region);
  }
  region.textContent = '';
  requestAnimationFrame(() => { region.textContent = message; });
}


/* ============================================================
   02. THEME (DARK MODE TOGGLE)
   ============================================================ */

const Theme = (() => {
  const STORAGE_KEY = 'lumiere-theme';
  const ATTR        = 'data-bs-theme';
  const DARK        = 'dark';
  const LIGHT       = 'light';

  /**
   * Apply a theme to <html> and update all toggle buttons
   */
  function apply(mode) {
    document.documentElement.setAttribute(ATTR, mode);
    document.body.setAttribute(ATTR, mode);

    const isDark = mode === DARK;

    $$('.btn-theme-toggle').forEach(btn => {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    });

    // Update meta theme-color for mobile browsers
    const metaTheme = $('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0d0d0d' : '#faf8f5');
    }
  }

  /**
   * Read preferred theme: stored preference → system preference → default light
   */
  function getPreferred() {
    const stored = storageGet(STORAGE_KEY);
    if (stored === DARK || stored === LIGHT) return stored;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return DARK;
    return LIGHT;
  }

  /**
   * Toggle current theme
   */
  function toggle() {
    const current = document.body.getAttribute(ATTR) || LIGHT;
    const next    = current === DARK ? LIGHT : DARK;
    apply(next);
    storageSet(STORAGE_KEY, next);
    announce(next === DARK ? 'Dark mode enabled' : 'Light mode enabled');
  }

  /**
   * Init — apply preferred theme and wire toggle buttons
   */
  function init() {
    apply(getPreferred());

    $$('.btn-theme-toggle').forEach(btn => {
      btn.addEventListener('click', toggle);
    });

    // Respond to OS-level preference changes
    window.matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', e => {
        // Only auto-switch if user hasn't manually set a preference
        if (!storageGet(STORAGE_KEY)) {
          apply(e.matches ? DARK : LIGHT);
        }
      });
  }

  return { init, toggle, apply };
})();


/* ============================================================
   03. HEADER — SCROLL STATE & STICKY BEHAVIOR
   ============================================================ */

const Header = (() => {
  const SCROLLED_CLASS = 'scrolled';
  const SCROLL_THRESHOLD = 40;

  function update() {
    const header = $('#site-header');
    if (!header) return;

    if (window.scrollY > SCROLL_THRESHOLD) {
      header.classList.add(SCROLLED_CLASS);
    } else {
      header.classList.remove(SCROLLED_CLASS);
    }
  }

  function init() {
    update();
    window.addEventListener('scroll', debounce(update, 50), { passive: true });
  }

  return { init };
})();


/* ============================================================
   04. MOBILE NAVIGATION
   ============================================================ */

const MobileNav = (() => {
  const OPEN_CLASS  = 'nav-open';
  const SHOW_CLASS  = 'show';

  function trapFocus(container) {
    const focusable = $$('a, button, input, [tabindex]:not([tabindex="-1"])', container)
      .filter(el => !el.disabled && el.offsetParent !== null);

    if (!focusable.length) return () => {};

    const first = focusable[0];
    const last  = focusable[focusable.length - 1];

    function handler(e) {
      if (e.key !== 'Tab') return;
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus(); }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }

    container.addEventListener('keydown', handler);
    return () => container.removeEventListener('keydown', handler);
  }

  function init() {
    const toggler  = $('.navbar-toggler');
    const collapse = $('#primaryNav');
    if (!toggler || !collapse) return;

    let removeTrap = () => {};

    // Close on Escape
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && collapse.classList.contains(SHOW_CLASS)) {
        collapse.classList.remove(SHOW_CLASS);
        toggler.setAttribute('aria-expanded', 'false');
        document.body.classList.remove(OPEN_CLASS);
        document.body.style.overflow = '';
        removeTrap();
        toggler.focus();
      }
    });

    // Close when a nav link is clicked (mobile)
    $$('.nav-link', collapse).forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth < 992) {
          collapse.classList.remove(SHOW_CLASS);
          toggler.setAttribute('aria-expanded', 'false');
          document.body.classList.remove(OPEN_CLASS);
          document.body.style.overflow = '';
          removeTrap();
        }
      });
    });

    // Bootstrap handles the toggle — observe class changes to manage body scroll
    const observer = new MutationObserver(() => {
      const isOpen = collapse.classList.contains(SHOW_CLASS);
      document.body.classList.toggle(OPEN_CLASS, isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';

      if (isOpen) {
        removeTrap = trapFocus(collapse);
        // Move focus into nav on open
        const firstLink = $('.nav-link', collapse);
        if (firstLink) setTimeout(() => firstLink.focus(), 50);
      } else {
        removeTrap();
      }
    });

    observer.observe(collapse, { attributes: true, attributeFilter: ['class'] });
  }

  return { init };
})();


/* ============================================================
   05. PORTFOLIO FILTER
   ============================================================ */

const PortfolioFilter = (() => {
  const HIDDEN_CLASS  = 'hidden';
  const ACTIVE_CLASS  = 'active';
  const FILTER_ATTR   = 'data-filter';
  const CATEGORY_ATTR = 'data-category';

  function filter(category, grid, buttons) {
    // Update button states
    buttons.forEach(btn => {
      const isActive = btn.getAttribute(FILTER_ATTR) === category;
      btn.classList.toggle(ACTIVE_CLASS, isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    // Show / hide items
    let visibleCount = 0;
    $$(`.portfolio-item, .journal-card-full`, grid).forEach(item => {
      const itemCategory = item.getAttribute(CATEGORY_ATTR) || '';
      const isVisible    = category === 'all' || itemCategory.includes(category);

      if (isVisible) {
        item.classList.remove(HIDDEN_CLASS);
        item.removeAttribute('aria-hidden');
        visibleCount++;
      } else {
        item.classList.add(HIDDEN_CLASS);
        item.setAttribute('aria-hidden', 'true');
      }
    });

    announce(`Showing ${visibleCount} ${category === 'all' ? 'all' : category} items`);
  }

  function init() {
    // Find all filter nav instances on the page
    $$('.portfolio-filter').forEach(nav => {
      const buttons  = $$('.portfolio-filter__btn', nav);
      if (!buttons.length) return;

      // The grid to filter is the next sibling section's grid, or the closest grid
      const section = nav.closest('section') || nav.closest('.container');
      const grid    = section
        ? section.nextElementSibling || section
        : document;

      buttons.forEach(btn => {
        btn.addEventListener('click', () => {
          const category = btn.getAttribute(FILTER_ATTR) || 'all';
          filter(category, grid, buttons);
        });
      });
    });
  }

  return { init };
})();


/* ============================================================
   06. PORTFOLIO LOAD MORE
   ============================================================ */

const LoadMore = (() => {
  const HIDDEN_CLASS  = 'hidden';
  const BATCH_SIZE    = 4;

  function init() {
    const btn = $('#load-more-btn');
    if (!btn) return;

    const items = $$('.portfolio-item');

    // Hide items beyond initial visible set
    const initialVisible = 8;
    items.forEach((item, i) => {
      if (i >= initialVisible) {
        item.classList.add(HIDDEN_CLASS);
        item.setAttribute('aria-hidden', 'true');
      }
    });

    // If nothing is hidden, hide the button entirely
    const hasHidden = items.some(item => item.classList.contains(HIDDEN_CLASS));
    if (!hasHidden) { btn.hidden = true; return; }

    btn.addEventListener('click', () => {
      const hidden = items.filter(item => item.classList.contains(HIDDEN_CLASS));
      const batch  = hidden.slice(0, BATCH_SIZE);

      batch.forEach(item => {
        item.classList.remove(HIDDEN_CLASS);
        item.removeAttribute('aria-hidden');
      });

      // Move focus to first newly revealed item
      if (batch[0]) {
        const link = $('a', batch[0]);
        if (link) link.focus();
      }

      // Hide button if no more items remain hidden
      const stillHidden = items.some(item => item.classList.contains(HIDDEN_CLASS));
      if (!stillHidden) {
        btn.hidden = true;
        announce('All projects loaded');
      } else {
        const remaining = items.filter(item => item.classList.contains(HIDDEN_CLASS)).length;
        announce(`${remaining} more projects to load`);
      }
    });
  }

  return { init };
})();


/* ============================================================
   07. CONTACT FORM VALIDATION & SUBMISSION
   ============================================================ */

const ContactForm = (() => {
  /**
   * Validate a single input element
   * Returns an error message string or empty string if valid
   */
  function validateField(field) {
    const value = field.value.trim();

    if (field.required && !value) {
      return 'This field is required.';
    }

    if (field.type === 'email' && value) {
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailPattern.test(value)) {
        return 'Please enter a valid email address.';
      }
    }

    if (field.type === 'url' && value) {
      try { new URL(value); } catch (_) {
        return 'Please enter a valid URL (e.g. https://yourbrand.com).';
      }
    }

    if (field.tagName === 'TEXTAREA' && field.required && value.length < 20) {
      return 'Please tell us a little more — at least 20 characters.';
    }

    return '';
  }

  /**
   * Show or clear an error for a field
   */
  function setError(field, message) {
    const errorId = field.getAttribute('aria-describedby');
    const errorEl = errorId ? document.getElementById(errorId) : null;

    if (message) {
      field.setAttribute('aria-invalid', 'true');
      field.classList.add('is-invalid');
      if (errorEl) errorEl.textContent = message;
    } else {
      field.removeAttribute('aria-invalid');
      field.classList.remove('is-invalid');
      field.classList.add('is-valid');
      if (errorEl) errorEl.textContent = '';
    }
  }

  /**
   * Validate the entire form — returns true if all fields pass
   */
  function validateForm(form) {
    const fields = $$('input:not([type="checkbox"]), select, textarea', form)
      .filter(f => f.closest('.contact-form__group'));

    const consentCheckbox = $('#contact-consent', form);

    let isValid = true;

    fields.forEach(field => {
      const error = validateField(field);
      setError(field, error);
      if (error) isValid = false;
    });

    // Consent checkbox validation
    if (consentCheckbox && !consentCheckbox.checked) {
      const errorEl = document.getElementById(consentCheckbox.getAttribute('aria-describedby'));
      if (errorEl) errorEl.textContent = 'Please accept our privacy policy to continue.';
      consentCheckbox.setAttribute('aria-invalid', 'true');
      isValid = false;
    } else if (consentCheckbox) {
      const errorEl = document.getElementById(consentCheckbox.getAttribute('aria-describedby'));
      if (errorEl) errorEl.textContent = '';
      consentCheckbox.removeAttribute('aria-invalid');
    }

    return isValid;
  }

  /**
   * Collect form data into an object
   */
  function collectData(form) {
    const data = {};
    const fields = $$('input, select, textarea', form);

    fields.forEach(field => {
      if (!field.name) return;

      if (field.type === 'checkbox') {
        if (field.name.endsWith('[]')) {
          const key = field.name.slice(0, -2);
          if (!data[key]) data[key] = [];
          if (field.checked) data[key].push(field.value);
        } else {
          data[field.name] = field.checked;
        }
      } else {
        data[field.name] = field.value.trim();
      }
    });

    return data;
  }

  /**
   * Show the success state
   */
  function showSuccess(form) {
    const formEl   = document.getElementById('contact-form');
    const successEl = document.getElementById('contact-success');
    if (formEl)   { formEl.hidden = true; }
    if (successEl) {
      successEl.hidden = false;
      successEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const heading = $('h3', successEl);
      if (heading) setTimeout(() => heading.focus(), 300);
    }
    announce('Your enquiry has been sent. We will be in touch within 48 hours.');
  }

  /**
   * Simulate form submission
   * Replace the contents of this function with your actual API call
   * e.g. fetch('/api/contact', { method: 'POST', body: JSON.stringify(data) })
   */
  function submit(btn, data) {
    btn.disabled = true;
    btn.textContent = 'Sending…';

    // --- Replace this block with your real form submission logic ---
    return new Promise(resolve => setTimeout(resolve, 1200));
    // ---------------------------------------------------------------
  }

  function init() {
    const submitBtn = $('#contact-submit');
    if (!submitBtn) return;

    const form = submitBtn.closest('.contact-form') || submitBtn.closest('form');
    if (!form) return;

    // Real-time validation on blur
    $$('input, select, textarea', form).forEach(field => {
      field.addEventListener('blur', () => {
        if (field.value.trim() || field.required) {
          const error = validateField(field);
          setError(field, error);
        }
      });

      // Clear error state on input
      field.addEventListener('input', () => {
        if (field.classList.contains('is-invalid')) {
          field.classList.remove('is-invalid');
          field.removeAttribute('aria-invalid');
          const errorId = field.getAttribute('aria-describedby');
          const errorEl = errorId ? document.getElementById(errorId) : null;
          if (errorEl) errorEl.textContent = '';
        }
      });
    });

    submitBtn.addEventListener('click', async () => {
      const isValid = validateForm(form);
      if (!isValid) {
        // Scroll to first error
        const firstError = $('.is-invalid', form);
        if (firstError) {
          firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
          firstError.focus();
        }
        announce('Please correct the errors in the form before submitting.');
        return;
      }

      const data = collectData(form);

      try {
        await submit(submitBtn, data);
        showSuccess(form);
      } catch (_) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Enquiry';
        announce('There was an error sending your enquiry. Please try again.');
      }
    });
  }

  return { init };
})();


/* ============================================================
   08. NEWSLETTER FORM
   ============================================================ */

const Newsletter = (() => {
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function init() {
    const btn   = $('#newsletter-submit');
    if (!btn) return;

    const input = $('#newsletter-email');
    if (!input) return;

    btn.addEventListener('click', () => {
      const email = input.value.trim();

      if (!email || !EMAIL_PATTERN.test(email)) {
        input.setAttribute('aria-invalid', 'true');
        input.style.borderColor = '#c0392b';
        input.focus();
        announce('Please enter a valid email address.');
        return;
      }

      input.removeAttribute('aria-invalid');
      btn.disabled = true;
      btn.textContent = 'Subscribing…';

      // --- Replace with real subscription API call ---
      setTimeout(() => {
        btn.textContent = 'Subscribed ✓';
        input.value = '';
        input.disabled = true;
        input.style.borderColor = '';
        announce('You have successfully subscribed to our newsletter.');
      }, 900);
      // -----------------------------------------------
    });

    // Remove error state on input
    input.addEventListener('input', () => {
      input.style.borderColor = '';
      input.removeAttribute('aria-invalid');
    });

    // Submit on Enter
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') btn.click();
    });
  }

  return { init };
})();


/* ============================================================
   09. SCROLL ANIMATIONS (INTERSECTION OBSERVER)
   ============================================================ */

const ScrollAnimations = (() => {
  const VISIBLE_CLASS = 'is-visible';

  // Elements to animate on scroll
  const SELECTORS = [
    '.service-card',
    '.case-card',
    '.portfolio-item',
    '.testimonial-card',
    '.value-card',
    '.process-step',
    '.timeline-item',
    '.pricing-card',
    '.team-card',
    '.journal-card-full',
    '.journal-card--featured',
    '.culture-perk',
    '.award-item',
    '.result-stat',
    '.studio-number',
    '.approach-stat',
    '.founder-credential',
    '.join-role',
    '.case-section',
    '.service-detail',
    '.section-header',
    '.philosophy-section__image-block',
    '.journal-featured__article',
  ].join(', ');

  function init() {
    // Respect reduced motion preference
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Make all elements immediately visible
      $$(SELECTORS).forEach(el => el.classList.add(VISIBLE_CLASS));
      return;
    }

    // Inject base transition styles dynamically
    const style = document.createElement('style');
    style.textContent = `
      .service-card,
      .case-card,
      .portfolio-item,
      .testimonial-card,
      .value-card,
      .process-step,
      .timeline-item,
      .pricing-card,
      .team-card,
      .journal-card-full,
      .journal-card--featured,
      .culture-perk,
      .award-item,
      .result-stat,
      .studio-number,
      .approach-stat,
      .founder-credential,
      .join-role,
      .case-section,
      .service-detail,
      .section-header,
      .philosophy-section__image-block,
      .journal-featured__article {
        opacity: 0;
        transform: translateY(20px);
        transition: opacity 0.6s cubic-bezier(0.16,1,0.3,1),
                    transform 0.6s cubic-bezier(0.16,1,0.3,1);
      }

      .is-visible {
        opacity: 1 !important;
        transform: translateY(0) !important;
      }
    `;
    document.head.appendChild(style);

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          // Stagger siblings in the same parent
          const siblings = $$('[data-animate]', entry.target.parentElement);
          const delay    = siblings.indexOf(entry.target) * 80;

          setTimeout(() => {
            entry.target.classList.add(VISIBLE_CLASS);
          }, Math.min(delay, 400));

          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold:  0.08,
      rootMargin: '0px 0px -40px 0px',
    });

    $$(SELECTORS).forEach(el => {
      el.setAttribute('data-animate', '');
      observer.observe(el);
    });
  }

  return { init };
})();


/* ============================================================
   10. MARQUEE PAUSE ON HOVER (ACCESSIBLE)
   ============================================================ */

const Marquee = (() => {
  function init() {
    $$('.marquee-section').forEach(section => {
      const inner = $('.marquee-inner', section);
      if (!inner) return;

      // Pause on hover — CSS handles this via animation-play-state
      // but we also need keyboard / focus handling for accessibility
      section.addEventListener('focusin', () => {
        inner.style.animationPlayState = 'paused';
      });

      section.addEventListener('focusout', () => {
        inner.style.animationPlayState = '';
      });

      // Allow users to pause with a button
      // The CSS already handles hover — this adds explicit keyboard support
    });
  }

  return { init };
})();


/* ============================================================
   11. ANNOUNCEMENT BAR DISMISS
   ============================================================ */

const AnnouncementBar = (() => {
  const STORAGE_KEY     = 'lumiere-announce-dismissed';
  const DISMISSED_CLASS = 'announce-dismissed';

  function init() {
    const bar = $('.announcement-bar');
    if (!bar) return;

    // If already dismissed in this session, hide immediately
    if (storageGet(STORAGE_KEY) === 'true') {
      bar.hidden = true;
      return;
    }

    // Add a close button dynamically
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'announcement-bar__close';
    closeBtn.setAttribute('aria-label', 'Dismiss announcement');
    closeBtn.innerHTML = '<i class="bi bi-x" aria-hidden="true"></i>';

    // Style it inline — avoids adding CSS for a single element
    Object.assign(closeBtn.style, {
      background:    'none',
      border:        'none',
      color:         'rgba(250,248,245,0.6)',
      cursor:        'pointer',
      padding:       '0 1rem',
      position:      'absolute',
      right:         '0',
      top:           '50%',
      transform:     'translateY(-50%)',
      fontSize:      '18px',
      lineHeight:    '1',
    });

    bar.style.position = 'relative';
    bar.appendChild(closeBtn);

    closeBtn.addEventListener('click', () => {
      bar.hidden = true;
      storageSet(STORAGE_KEY, 'true');
      document.body.classList.add(DISMISSED_CLASS);
    });
  }

  return { init };
})();


/* ============================================================
   12. SMOOTH ANCHOR SCROLL
   ============================================================ */

const SmoothScroll = (() => {
  function init() {
    $$('a[href^="#"]').forEach(link => {
      link.addEventListener('click', e => {
        const href   = link.getAttribute('href');
        if (href === '#') return;

        const target = document.querySelector(href);
        if (!target) return;

        e.preventDefault();

        const header      = $('#site-header');
        const announce    = $('.announcement-bar');
        const headerH     = header  ? header.offsetHeight  : 0;
        const announceH   = announce && !announce.hidden ? announce.offsetHeight : 0;
        const offset      = headerH + announceH + 24;
        const targetY     = target.getBoundingClientRect().top + window.scrollY - offset;

        window.scrollTo({ top: targetY, behavior: 'smooth' });

        // Update URL without triggering scroll
        history.pushState(null, '', href);

        // Move focus to target for accessibility
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      });
    });
  }

  return { init };
})();


/* ============================================================
   13. ACTIVE NAV LINK
   ============================================================ */

const ActiveNav = (() => {
  function init() {
    const currentPath = window.location.pathname.split('/').pop() || 'index.html';

    $$('.navbar-nav .nav-link').forEach(link => {
      const href = link.getAttribute('href');
      if (!href) return;

      const linkPath = href.split('/').pop().split('?')[0].split('#')[0];

      if (linkPath === currentPath) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      } else {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
      }
    });
  }

  return { init };
})();


/* ============================================================
   14. INIT
   All modules are initialised here after DOM is ready.
   ============================================================ */

function initAll() {
  Theme.init();
  Header.init();
  MobileNav.init();
  PortfolioFilter.init();
  LoadMore.init();
  ContactForm.init();
  Newsletter.init();
  ScrollAnimations.init();
  Marquee.init();
  AnnouncementBar.init();
  SmoothScroll.init();
  ActiveNav.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAll);
} else {
  initAll();
}
