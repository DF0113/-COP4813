/**
 * COP4813 - Mobile Navigation, Touch Interactivity & Device Detection
 * Student: Dakota Freed
 * 
 * Features:
 *   - Instant touch & click event handling without 300ms mobile tap latency
 *   - Accessible ARIA expanded/collapsed state management
 *   - Outside-click & Escape-key dismiss handlers
 *   - Tactile touch feedback styling for links and buttons
 *   - Viewport orientation and resize adaptation
 *   - Alternate stylesheet switcher (Option 1 support)
 */

(function () {
    'use strict';

    // Initialize once the DOM is fully loaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMobileEnhancements);
    } else {
        initMobileEnhancements();
    }

    function initMobileEnhancements() {
        setupMobileMenu();
        setupTouchFeedback();
        setupStylesheetSwitcher();
        setupDeviceOrientationListener();
    }

    /**
     * Sets up the mobile hamburger/drawer menu with touch and click handling
     */
    function setupMobileMenu() {
        const nav = document.querySelector('nav');
        if (!nav) return;

        let toggleBtn = document.getElementById('menu-toggle');
        const navMenu = nav.querySelector('ul');
        if (!navMenu) return;

        // If toggle button doesn't exist in markup yet, dynamically inject it
        if (!toggleBtn) {
            toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.id = 'menu-toggle';
            toggleBtn.className = 'menu-toggle';
            toggleBtn.setAttribute('aria-expanded', 'false');
            toggleBtn.setAttribute('aria-controls', 'nav-menu');
            toggleBtn.setAttribute('aria-label', 'Toggle navigation menu');
            toggleBtn.innerHTML = '<span class="menu-icon" aria-hidden="true">&#9776;</span><span class="menu-text">Menu</span>';
            nav.insertBefore(toggleBtn, navMenu);
        }

        // Ensure nav list has consistent id and class for ARIA mapping
        if (!navMenu.id) navMenu.id = 'nav-menu';
        navMenu.classList.add('nav-links');

        // Track state
        let isOpen = false;

        function toggleMenu(e) {
            if (e) {
                // Prevent ghost click emulation on touch devices
                if (e.type === 'touchstart') {
                    e.preventDefault();
                }
            }

            isOpen = !isOpen;
            applyMenuState(isOpen);
        }

        function closeMenu() {
            if (!isOpen) return;
            isOpen = false;
            applyMenuState(false);
        }

        function applyMenuState(open) {
            toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open) {
                navMenu.classList.add('nav-open');
                toggleBtn.classList.add('is-active');
                toggleBtn.innerHTML = '<span class="menu-icon" aria-hidden="true">&times;</span><span class="menu-text">Close Menu</span>';
            } else {
                navMenu.classList.remove('nav-open');
                toggleBtn.classList.remove('is-active');
                toggleBtn.innerHTML = '<span class="menu-icon" aria-hidden="true">&#9776;</span><span class="menu-text">Menu</span>';
            }
        }

        // Attach both touchstart and click events for immediate responsiveness
        toggleBtn.addEventListener('touchstart', toggleMenu, { passive: false });
        toggleBtn.addEventListener('click', toggleMenu);

        // Close menu when clicking/tapping any navigation link
        const links = navMenu.querySelectorAll('a');
        links.forEach(link => {
            link.addEventListener('click', () => {
                if (window.innerWidth <= 768) {
                    closeMenu();
                }
            });
        });

        // Close menu when clicking/tapping outside the navigation element
        document.addEventListener('click', (e) => {
            if (isOpen && !nav.contains(e.target)) {
                closeMenu();
            }
        });

        document.addEventListener('touchstart', (e) => {
            if (isOpen && !nav.contains(e.target)) {
                closeMenu();
            }
        }, { passive: true });

        // Close menu on Escape key press for keyboard accessibility
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && isOpen) {
                closeMenu();
                toggleBtn.focus();
            }
        });

        // Reset menu state when resizing window back to desktop width
        window.addEventListener('resize', () => {
            if (window.innerWidth > 768 && isOpen) {
                closeMenu();
            }
        });
    }

    /**
     * Adds tactile active feedback on touch devices
     */
    function setupTouchFeedback() {
        const touchableElements = document.querySelectorAll('nav a, button, .btn-primary, .btn-secondary, .preset-btn, .mobile-card');
        touchableElements.forEach(el => {
            el.addEventListener('touchstart', () => {
                el.classList.add('touch-active');
            }, { passive: true });

            el.addEventListener('touchend', () => {
                el.classList.remove('touch-active');
            }, { passive: true });

            el.addEventListener('touchcancel', () => {
                el.classList.remove('touch-active');
            }, { passive: true });
        });
    }

    /**
     * Supports Option 1: Live Stylesheet Switcher (Standard CSS vs Dedicated Mobile CSS)
     */
    function setupStylesheetSwitcher() {
        const switcherBtn = document.getElementById('btn-toggle-stylesheet');
        if (!switcherBtn) return;

        const mainStylesheet = document.querySelector('link[rel="stylesheet"]');
        if (!mainStylesheet) return;

        switcherBtn.addEventListener('click', () => {
            const currentHref = mainStylesheet.getAttribute('href');
            if (currentHref.includes('styles-mobile.css')) {
                mainStylesheet.setAttribute('href', 'styles.css');
                switcherBtn.textContent = 'Switch to Dedicated Mobile CSS (Option 1)';
                switcherBtn.setAttribute('aria-pressed', 'false');
            } else {
                mainStylesheet.setAttribute('href', 'styles-mobile.css');
                switcherBtn.textContent = 'Switch Back to Standard CSS';
                switcherBtn.setAttribute('aria-pressed', 'true');
            }
        });
    }

    /**
     * Log orientation change events for debugging / responsive verification
     */
    function setupDeviceOrientationListener() {
        window.addEventListener('orientationchange', () => {
            const orientation = window.orientation === 0 || window.orientation === 180 ? 'Portrait' : 'Landscape';
            const logElement = document.getElementById('mobile-orientation-status');
            if (logElement) {
                logElement.textContent = `Current Orientation: ${orientation} (${window.innerWidth}px wide)`;
            }
        });
    }
})();
