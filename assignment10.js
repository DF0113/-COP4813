/**
 * COP4813 Assignment 10 - Mobile Viewport Simulator & Interactive Audit Explorer
 * Student: Dakota Freed
 * 
 * Features:
 *   - Live interactive device frame switcher (iPhone, Galaxy, Pixel, iPad, Desktop)
 *   - Device orientation toggle (Portrait <-> Landscape)
 *   - Real-time viewport dimension readouts
 *   - Interactive Lighthouse metric details expander
 */

document.addEventListener('DOMContentLoaded', () => {
    initDeviceSimulator();
    initMetricExpanders();
});

/**
 * Manages the live interactive mobile device simulator
 */
function initDeviceSimulator() {
    const frameContainer = document.getElementById('simulator-frame-container');
    const iframe = document.getElementById('simulator-iframe');
    const orientationBtn = document.getElementById('btn-rotate-device');
    const dimensionDisplay = document.getElementById('simulator-dimensions');
    const urlDisplay = document.getElementById('simulator-url');
    const deviceButtons = document.querySelectorAll('.device-btn[data-width]');

    if (!frameContainer || !iframe) return;

    let currentWidth = 390;
    let currentHeight = 720;
    let isLandscape = false;
    let currentDeviceName = 'iPhone 14 / 15';

    function updateSimulatorView() {
        const targetWidth = isLandscape ? currentHeight : currentWidth;
        const targetHeight = isLandscape ? currentWidth : currentHeight;

        frameContainer.style.width = `${targetWidth}px`;
        iframe.style.width = '100%';
        iframe.style.height = `${targetHeight}px`;

        if (dimensionDisplay) {
            dimensionDisplay.textContent = `${targetWidth} × ${targetHeight} px (${isLandscape ? 'Landscape' : 'Portrait'})`;
        }

        const notch = document.getElementById('phone-notch');
        if (notch) {
            notch.style.display = isLandscape ? 'none' : 'flex';
        }
    }

    // Attach listeners to device preset buttons
    deviceButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            deviceButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            currentWidth = parseInt(btn.dataset.width, 10);
            currentHeight = parseInt(btn.dataset.height, 10);
            currentDeviceName = btn.dataset.device || btn.textContent.trim();

            if (urlDisplay) {
                const targetSrc = btn.dataset.src || 'index.html';
                iframe.src = targetSrc;
                urlDisplay.textContent = targetSrc;
            }

            updateSimulatorView();
        });
    });

    // Orientation rotation toggle
    if (orientationBtn) {
        orientationBtn.addEventListener('click', () => {
            isLandscape = !isLandscape;
            orientationBtn.classList.toggle('active', isLandscape);
            orientationBtn.innerHTML = isLandscape
                ? '<span>🔄</span> Rotate to Portrait'
                : '<span>🔄</span> Rotate to Landscape';
            updateSimulatorView();
        });
    }

    // Initial update
    updateSimulatorView();
}

/**
 * Metric card interaction for detailed audit explanations
 */
function initMetricExpanders() {
    const cwvCards = document.querySelectorAll('.cwv-card');
    cwvCards.forEach(card => {
        card.style.cursor = 'pointer';
        card.title = 'Click to view technical audit specification';
        card.addEventListener('click', () => {
            cwvCards.forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
        });
    });
}
