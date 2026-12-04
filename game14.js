/**
 * COP4813 Web Systems - Assignment 14: Pyramath Expanded Edition
 * Student: Dakota Freed
 *
 * New Features & Continuation from Assignment 13:
 *  - Selectable Pyramid Base Size: 5 cards (15 total), 6 cards (21 total), or 7 cards (28 total)
 *  - Two Distinct Game Versions:
 *      1. Classic Pyramid Builder: Build upward from the base row using a 4-card hand + Draw/Discard piles
 *      2. Missing Pieces Puzzle: Pre-built valid pyramid with missing slots; all missing cards start
 *         in the player's hand and must be deduced and placed into the right spots
 *  - Bidirectional Triangle Arithmetic Validation (evaluates both child pairs below AND parent/sibling triangles above)
 *  - Clickable recovery in Missing Pieces mode (click any player-placed card to return it to hand)
 *  - Real-time Deduction Assistant, Smart Hints, Undo Move, Web Audio SFX, & Persistent Leaderboard
 */

(function () {
    'use strict';

    // Game Configuration Constants
    const HAND_SIZE_CLASSIC = 4;
    const BASE_POINTS_BY_ROW = [0, 100, 200, 350, 550, 800, 1200]; // Supports up to 7 rows (0..6)
    const SUMMIT_BONUS_BY_BASE = { 5: 1500, 6: 2200, 7: 3000 };
    const MISSING_COUNT_BY_BASE = { 5: 6, 6: 8, 7: 10 };
    const SPEEDRUN_LIMIT_BY_BASE = { 5: 180, 6: 240, 7: 300 };

    // Game State
    let gameVersion = 'classic'; // 'classic' or 'missing'
    let baseSize = 5; // 5, 6, or 7
    let gameMode = 'standard'; // 'standard', 'novice', 'speedrun'

    let deck = [];
    let hand = [];
    let discardPile = [];
    let pyramid = []; // pyramid[r][c] -> { id, value, isFixed, placedPoints, placedOp } | null
    let puzzleSolution = []; // In 'missing' version, stores generated valid digits [r][c]
    let totalTargets = 10; // Number of slots the player must fill

    let score = 0;
    let movesCount = 0;
    let attemptsCount = 0;
    let combo = 0;
    let maxCombo = 0;
    let operationsCount = { add: 0, sub: 0, mul: 0, div: 0 };
    let isGameOver = false;
    let isPaused = false;
    let timerSeconds = 0;
    let timerInterval = null;
    let selectedHandIndex = null;
    let draggedHandIndex = null;
    let moveHistory = [];
    let isMuted = false;

    // Web Audio Context
    let audioCtx = null;

    // DOM Elements Cache
    let pyramidBoardEl;
    let handCardsEl;
    let handTitleEl;
    let handKeyboardHintEl;
    let drawPileBoxEl;
    let discardPileBoxEl;
    let drawPileBtnEl;
    let drawPileCountEl;
    let discardPileTopEl;
    let scoreValueEl;
    let timerValueEl;
    let timerLabelEl;
    let accuracyValueEl;
    let progressValueEl;
    let comboValueEl;
    let opAddCountEl;
    let opSubCountEl;
    let opMulCountEl;
    let opDivCountEl;
    let equationPreviewEl;
    let puzzleBannerEl;
    let victoryModalEl;
    let rulesModalEl;
    let versionSelectEl;
    let baseSizeBtns;
    let modeSelectEl;
    let muteToggleBtnEl;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGameApp);
    } else {
        initGameApp();
    }

    function initGameApp() {
        cacheDomElements();
        loadAudioPreference();
        attachEventListeners();
        loadLeaderboard();
        startNewGame();
    }

    function cacheDomElements() {
        pyramidBoardEl = document.getElementById('pyramid-board');
        handCardsEl = document.getElementById('hand-cards-container');
        handTitleEl = document.getElementById('hand-title-text');
        handKeyboardHintEl = document.getElementById('hand-keyboard-hint');
        drawPileBoxEl = document.getElementById('draw-pile-box');
        discardPileBoxEl = document.getElementById('discard-pile-box');
        drawPileBtnEl = document.getElementById('draw-pile-btn');
        drawPileCountEl = document.getElementById('draw-pile-count');
        discardPileTopEl = document.getElementById('discard-pile-top');
        scoreValueEl = document.getElementById('stat-score-value');
        timerValueEl = document.getElementById('stat-timer-value');
        timerLabelEl = document.getElementById('stat-timer-label');
        accuracyValueEl = document.getElementById('stat-accuracy-value');
        progressValueEl = document.getElementById('stat-progress-value');
        comboValueEl = document.getElementById('stat-combo-value');
        opAddCountEl = document.getElementById('op-count-add');
        opSubCountEl = document.getElementById('op-count-sub');
        opMulCountEl = document.getElementById('op-count-mul');
        opDivCountEl = document.getElementById('op-count-div');
        equationPreviewEl = document.getElementById('equation-preview-box');
        puzzleBannerEl = document.getElementById('puzzle-mode-banner');
        victoryModalEl = document.getElementById('victory-modal');
        rulesModalEl = document.getElementById('rules-modal');
        versionSelectEl = document.getElementById('game-version-select');
        baseSizeBtns = document.querySelectorAll('.base-size-btn');
        modeSelectEl = document.getElementById('game-mode-select');
        muteToggleBtnEl = document.getElementById('mute-toggle-btn');
    }

    function attachEventListeners() {
        if (drawPileBtnEl) {
            drawPileBtnEl.addEventListener('click', handleDrawOrRecycle);
        }

        const newGameBtn = document.getElementById('btn-new-game');
        if (newGameBtn) {
            newGameBtn.addEventListener('click', () => startNewGame());
        }

        if (versionSelectEl) {
            versionSelectEl.addEventListener('change', function () {
                gameVersion = this.value;
                startNewGame();
            });
        }

        // Quick-switch version pill buttons if present
        document.querySelectorAll('.version-pill-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                const ver = this.getAttribute('data-version');
                if (ver && ver !== gameVersion) {
                    gameVersion = ver;
                    if (versionSelectEl) versionSelectEl.value = ver;
                    startNewGame();
                }
            });
        });

        baseSizeBtns.forEach(btn => {
            btn.addEventListener('click', function () {
                const size = parseInt(this.getAttribute('data-base-size'), 10);
                if ([5, 6, 7].includes(size) && size !== baseSize) {
                    baseSize = size;
                    startNewGame();
                }
            });
        });

        if (modeSelectEl) {
            modeSelectEl.addEventListener('change', function () {
                gameMode = this.value;
                startNewGame();
            });
        }

        const hintBtn = document.getElementById('btn-hint');
        if (hintBtn) {
            hintBtn.addEventListener('click', provideHint);
        }

        const undoBtn = document.getElementById('btn-undo');
        if (undoBtn) {
            undoBtn.addEventListener('click', undoLastMove);
        }

        const btnRules = document.getElementById('btn-view-rules');
        if (btnRules) {
            btnRules.addEventListener('click', () => openModal(rulesModalEl));
        }

        const btnCloseRules = document.getElementById('btn-close-rules');
        if (btnCloseRules) {
            btnCloseRules.addEventListener('click', () => closeModal(rulesModalEl));
        }

        const btnPlayAgain = document.getElementById('btn-play-again');
        if (btnPlayAgain) {
            btnPlayAgain.addEventListener('click', () => {
                closeModal(victoryModalEl);
                startNewGame();
            });
        }

        const btnCloseVictory = document.getElementById('btn-close-victory');
        if (btnCloseVictory) {
            btnCloseVictory.addEventListener('click', () => closeModal(victoryModalEl));
        }

        if (muteToggleBtnEl) {
            muteToggleBtnEl.addEventListener('click', toggleMute);
        }

        const btnClearLeaderboard = document.getElementById('btn-clear-leaderboard');
        if (btnClearLeaderboard) {
            btnClearLeaderboard.addEventListener('click', clearLeaderboard);
        }

        window.addEventListener('click', (e) => {
            if (e.target === rulesModalEl) closeModal(rulesModalEl);
            if (e.target === victoryModalEl) closeModal(victoryModalEl);
        });

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeModal(rulesModalEl);
                closeModal(victoryModalEl);
            }
            if (/^[1-9]$/.test(e.key)) {
                const idx = parseInt(e.key, 10) - 1;
                if (idx < hand.length && !isGameOver) {
                    selectHandCard(idx);
                }
            }
        });
    }

    function getAllowedOps() {
        return gameMode === 'novice' ? ['add', 'sub'] : ['add', 'sub', 'mul', 'div'];
    }

    function createDeck() {
        const copies = baseSize === 5 ? 6 : 8; // 60 cards for base 5; 80 cards for base 6 & 7
        const newDeck = [];
        let idCounter = 1;
        for (let copy = 0; copy < copies; copy++) {
            for (let digit = 0; digit <= 9; digit++) {
                newDeck.push({
                    id: `card14_${idCounter++}`,
                    value: digit
                });
            }
        }
        return shuffle(newDeck);
    }

    function shuffle(array) {
        const arr = array.slice();
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    /**
     * Generates a complete mathematically valid pyramid for Missing Pieces Puzzle mode
     */
    function buildValidCompletePyramid(size, allowedOps) {
        const grid = [];
        let idCounter = 1;

        // Row 0: random digits 0..9
        const row0 = [];
        for (let c = 0; c < size; c++) {
            row0.push({
                id: `puz_${idCounter++}`,
                value: Math.floor(Math.random() * 10),
                isFixed: true
            });
        }
        grid.push(row0);

        // Rows 1 .. size-1: compute valid operations from two cards underneath
        for (let r = 1; r < size; r++) {
            const rowLen = size - r;
            const rowCards = [];
            for (let c = 0; c < rowLen; c++) {
                const a = grid[r - 1][c].value;
                const b = grid[r - 1][c + 1].value;
                const ops = getOperationsForPair(a, b, allowedOps);
                const chosen = ops[Math.floor(Math.random() * ops.length)];
                rowCards.push({
                    id: `puz_${idCounter++}`,
                    value: chosen.result,
                    isFixed: true
                });
            }
            grid.push(rowCards);
        }

        return grid;
    }

    /**
     * Chooses K slots to remove so each missing slot retains at least one intact 2-neighbor clue
     */
    function selectMissingPositions(grid, size, targetCount) {
        const allCoords = [];
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size - r; c++) {
                allCoords.push({ r, c });
            }
        }

        const shuffled = shuffle(allCoords);
        const removedSet = new Set();

        const key = (r, c) => `${r},${c}`;

        function hasIntactTriangle(r, c, testRemovedSet) {
            // 1. Children below
            if (r > 0 && !testRemovedSet.has(key(r - 1, c)) && !testRemovedSet.has(key(r - 1, c + 1))) {
                return true;
            }
            // 2. Left parent & sibling
            if (r < size - 1 && c > 0 && !testRemovedSet.has(key(r + 1, c - 1)) && !testRemovedSet.has(key(r, c - 1))) {
                return true;
            }
            // 3. Right parent & sibling
            if (r < size - 1 && c < size - r - 1 && !testRemovedSet.has(key(r + 1, c)) && !testRemovedSet.has(key(r, c + 1))) {
                return true;
            }
            return false;
        }

        // Greedy pass ensuring every removed slot still has at least one 2-card clue
        for (const coord of shuffled) {
            if (removedSet.size >= targetCount) break;
            const candidateKey = key(coord.r, coord.c);
            const testSet = new Set(removedSet);
            testSet.add(candidateKey);

            let validAll = true;
            for (const k of testSet) {
                const [rr, cc] = k.split(',').map(Number);
                if (!hasIntactTriangle(rr, cc, testSet)) {
                    validAll = false;
                    break;
                }
            }
            if (validAll) {
                removedSet.add(candidateKey);
            }
        }

        // Fallback top-up if ever needed
        if (removedSet.size < targetCount) {
            for (const coord of shuffled) {
                if (removedSet.size >= targetCount) break;
                const k = key(coord.r, coord.c);
                if (!removedSet.has(k)) removedSet.add(k);
            }
        }

        return Array.from(removedSet).map(k => {
            const [r, c] = k.split(',').map(Number);
            return { r, c };
        });
    }

    /**
     * Starts or resets a game session
     */
    function startNewGame() {
        clearInterval(timerInterval);

        deck = createDeck();
        hand = [];
        discardPile = [];
        puzzleSolution = [];
        score = 0;
        movesCount = 0;
        attemptsCount = 0;
        combo = 0;
        maxCombo = 0;
        operationsCount = { add: 0, sub: 0, mul: 0, div: 0 };
        isGameOver = false;
        isPaused = false;
        selectedHandIndex = null;
        draggedHandIndex = null;
        moveHistory = [];

        updateControlStatesUI();

        if (gameVersion === 'classic') {
            // Classic Builder Mode with 5, 6, or 7 base cards
            pyramid = [];
            for (let r = 0; r < baseSize; r++) {
                const rowCards = [];
                const cols = baseSize - r;
                for (let c = 0; c < cols; c++) {
                    rowCards.push(null);
                }
                pyramid.push(rowCards);
            }

            // Deal foundation row
            for (let c = 0; c < baseSize; c++) {
                const card = deck.pop();
                card.isFixed = true;
                pyramid[0][c] = card;
            }

            // Deal 4 cards to hand
            for (let i = 0; i < HAND_SIZE_CLASSIC; i++) {
                if (deck.length > 0) hand.push(deck.pop());
            }

            totalTargets = (baseSize * (baseSize - 1)) / 2; // 10, 15, or 21
        } else {
            // Missing Pieces Puzzle Mode
            const allowedOps = getAllowedOps();
            const fullPyramid = buildValidCompletePyramid(baseSize, allowedOps);

            // Store solution snapshot
            puzzleSolution = fullPyramid.map(row => row.map(cell => cell.value));
            pyramid = fullPyramid.map(row => row.map(cell => ({ ...cell })));

            const missingCount = MISSING_COUNT_BY_BASE[baseSize] || 6;
            const missingCoords = selectMissingPositions(pyramid, baseSize, missingCount);

            const extractedCards = [];
            missingCoords.forEach(({ r, c }) => {
                const card = pyramid[r][c];
                card.isFixed = false;
                extractedCards.push(card);
                pyramid[r][c] = null;
            });

            hand = shuffle(extractedCards);
            totalTargets = extractedCards.length;
        }

        // Timer Setup
        if (gameMode === 'speedrun') {
            timerSeconds = SPEEDRUN_LIMIT_BY_BASE[baseSize] || 180;
            if (timerLabelEl) timerLabelEl.textContent = 'Time Left';
        } else {
            timerSeconds = 0;
            if (timerLabelEl) timerLabelEl.textContent = 'Elapsed Time';
        }
        startTimer();

        renderPyramidBoard();
        renderHand();
        renderDeckAndDiscard();
        updateDashboard();
        clearEquationPreview();
    }

    function updateControlStatesUI() {
        // Highlight active base size button
        baseSizeBtns.forEach(btn => {
            const size = parseInt(btn.getAttribute('data-base-size'), 10);
            btn.classList.toggle('active', size === baseSize);
            btn.setAttribute('aria-pressed', size === baseSize ? 'true' : 'false');
        });

        // Highlight version toggle buttons
        document.querySelectorAll('.version-pill-btn').forEach(btn => {
            const ver = btn.getAttribute('data-version');
            btn.classList.toggle('active', ver === gameVersion);
            btn.setAttribute('aria-pressed', ver === gameVersion ? 'true' : 'false');
        });

        // Show/hide piles and puzzle banner based on gameVersion
        if (gameVersion === 'missing') {
            if (drawPileBoxEl) drawPileBoxEl.style.display = 'none';
            if (discardPileBoxEl) discardPileBoxEl.style.display = 'none';
            if (puzzleBannerEl) puzzleBannerEl.style.display = 'block';
            if (handTitleEl) handTitleEl.textContent = 'Missing Cards Hand (Place All Into "?" Slots)';
            if (handKeyboardHintEl) handKeyboardHintEl.textContent = 'Click a placed card to return it';
        } else {
            if (drawPileBoxEl) drawPileBoxEl.style.display = 'flex';
            if (discardPileBoxEl) discardPileBoxEl.style.display = 'flex';
            if (puzzleBannerEl) puzzleBannerEl.style.display = 'none';
            if (handTitleEl) handTitleEl.textContent = 'Player Hand (Drag or Click to Select)';
            if (handKeyboardHintEl) handKeyboardHintEl.textContent = 'Keyboard: Keys [1] - [4]';
        }

        // Update board size class for responsive scaling
        if (pyramidBoardEl) {
            pyramidBoardEl.classList.remove('base-5', 'base-6', 'base-7');
            pyramidBoardEl.classList.add(`base-${baseSize}`);
        }
    }

    function startTimer() {
        clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            if (isGameOver || isPaused) return;

            if (gameMode === 'speedrun') {
                timerSeconds--;
                if (timerSeconds <= 0) {
                    timerSeconds = 0;
                    updateDashboard();
                    handleTimeOut();
                    return;
                }
            } else {
                timerSeconds++;
            }
            updateDashboard();
        }, 1000);
    }

    function handleTimeOut() {
        clearInterval(timerInterval);
        isGameOver = true;
        playSound('error');
        showFloatNotification("Time's up! Speed Run Challenge ended.", 'error');
    }

    /**
     * Renders the pyramid board dynamically for 5, 6, or 7 rows
     */
    function renderPyramidBoard() {
        if (!pyramidBoardEl) return;
        pyramidBoardEl.innerHTML = '';

        for (let r = baseSize - 1; r >= 0; r--) {
            const rowEl = document.createElement('div');
            rowEl.className = `pyramid-row pyramid-row-${r + 1}`;
            rowEl.setAttribute('data-row', r);

            const rowBadge = document.createElement('div');
            rowBadge.className = 'pyramid-row-label';
            rowBadge.textContent = r === 0 ? 'Row 1 (Base)' : (r === baseSize - 1 ? `Row ${baseSize} (Summit)` : `Row ${r + 1}`);
            rowEl.appendChild(rowBadge);

            const slotsGroup = document.createElement('div');
            slotsGroup.className = 'pyramid-slots-group';

            const cols = baseSize - r;
            for (let c = 0; c < cols; c++) {
                const card = pyramid[r][c];
                const slotEl = document.createElement('div');
                slotEl.className = 'pyramid-slot';
                slotEl.setAttribute('data-row', r);
                slotEl.setAttribute('data-col', c);
                slotEl.setAttribute('tabindex', '0');

                if (card) {
                    slotEl.classList.add('slot-filled');
                    const isBaseFoundation = (r === 0 && card.isFixed);
                    const isPlayerPlacedPuzzle = (gameVersion === 'missing' && !card.isFixed);
                    const cardEl = createCardElement(card, false, isBaseFoundation, isPlayerPlacedPuzzle);

                    if (isPlayerPlacedPuzzle && !isGameOver) {
                        cardEl.title = 'Click to return this placed card back to your hand';
                        slotEl.classList.add('slot-player-placed');
                        slotEl.addEventListener('click', () => returnPuzzleCardToHand(r, c));
                        slotEl.addEventListener('keydown', (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                returnPuzzleCardToHand(r, c);
                            }
                        });
                    }

                    slotEl.appendChild(cardEl);
                } else {
                    const isUnlocked = (gameVersion === 'missing') ? true : isSlotUnlockedClassic(r, c);
                    if (isUnlocked) {
                        slotEl.classList.add('slot-unlocked');
                        if (gameVersion === 'missing') {
                            slotEl.classList.add('slot-missing-target');
                            slotEl.innerHTML = '<span class="missing-qmark">?</span>';
                            slotEl.setAttribute('aria-label', `Row ${r + 1}, Slot ${c + 1}: Missing card slot.`);
                        } else {
                            slotEl.setAttribute('aria-label', `Row ${r + 1}, Slot ${c + 1}: Unlocked. Drop or tap card here.`);
                        }

                        slotEl.addEventListener('mouseenter', () => previewSlotEquations(r, c));
                        slotEl.addEventListener('mouseleave', clearEquationPreview);
                        slotEl.addEventListener('focus', () => previewSlotEquations(r, c));
                        slotEl.addEventListener('blur', clearEquationPreview);

                        slotEl.addEventListener('click', () => handleSlotClick(r, c));
                        setupSlotDropEvents(slotEl, r, c);
                    } else {
                        slotEl.classList.add('slot-locked');
                        slotEl.setAttribute('aria-label', `Row ${r + 1}, Slot ${c + 1}: Locked. Fill supporting cards first.`);
                        slotEl.innerHTML = '<span class="lock-icon">&#128274;</span>';
                    }
                }

                slotsGroup.appendChild(slotEl);
            }

            rowEl.appendChild(slotsGroup);
            pyramidBoardEl.appendChild(rowEl);
        }

        // Re-apply eligible slot highlights if a card is selected
        if (selectedHandIndex !== null && hand[selectedHandIndex]) {
            highlightEligibleSlotsForCard(hand[selectedHandIndex].value);
        }
    }

    function isSlotUnlockedClassic(r, c) {
        if (r === 0) return true;
        return pyramid[r - 1][c] !== null && pyramid[r - 1][c + 1] !== null;
    }

    function createCardElement(card, isDraggable = false, isFoundation = false, isPlayerPlacedPuzzle = false) {
        const cardEl = document.createElement('div');
        cardEl.className = `pyramid-card card-val-${card.value}`;
        if (isFoundation) cardEl.classList.add('card-foundation');
        if (isPlayerPlacedPuzzle) cardEl.classList.add('card-puzzle-placed');

        const digitTop = document.createElement('span');
        digitTop.className = 'card-digit-corner top-left';
        digitTop.textContent = card.value;

        const digitCenter = document.createElement('span');
        digitCenter.className = 'card-digit-center';
        digitCenter.textContent = card.value;

        const digitBottom = document.createElement('span');
        digitBottom.className = 'card-digit-corner bottom-right';
        digitBottom.textContent = card.value;

        cardEl.appendChild(digitTop);
        cardEl.appendChild(digitCenter);
        cardEl.appendChild(digitBottom);

        if (isDraggable) {
            cardEl.setAttribute('draggable', 'true');
            cardEl.classList.add('card-draggable');
        }

        return cardEl;
    }

    function renderHand() {
        if (!handCardsEl) return;
        handCardsEl.innerHTML = '';

        handCardsEl.classList.toggle('puzzle-hand-grid', gameVersion === 'missing');

        if (hand.length === 0) {
            handCardsEl.innerHTML = '<div class="hand-empty-msg">All cards placed!</div>';
            return;
        }

        hand.forEach((card, idx) => {
            const cardWrapper = document.createElement('div');
            cardWrapper.className = 'hand-card-wrapper';
            if (idx === selectedHandIndex) {
                cardWrapper.classList.add('selected-hand-card');
            }

            const cardEl = createCardElement(card, !isGameOver, false, false);

            cardEl.addEventListener('dragstart', (e) => {
                if (isGameOver) return;
                draggedHandIndex = idx;
                cardEl.classList.add('card-dragging');
                e.dataTransfer.setData('text/plain', idx.toString());
                e.dataTransfer.effectAllowed = 'move';
            });

            cardEl.addEventListener('dragend', () => {
                draggedHandIndex = null;
                cardEl.classList.remove('card-dragging');
            });

            cardWrapper.addEventListener('click', () => {
                if (!isGameOver) selectHandCard(idx);
            });

            cardWrapper.setAttribute('tabindex', '0');
            cardWrapper.setAttribute('role', 'button');
            cardWrapper.setAttribute('aria-label', `Card value ${card.value}, press Enter to select`);
            cardWrapper.addEventListener('keydown', (e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isGameOver) {
                    e.preventDefault();
                    selectHandCard(idx);
                }
            });

            cardWrapper.appendChild(cardEl);
            handCardsEl.appendChild(cardWrapper);
        });
    }

    function selectHandCard(index) {
        if (selectedHandIndex === index) {
            selectedHandIndex = null;
            clearEquationPreview();
            clearSlotHighlights();
        } else {
            selectedHandIndex = index;
            highlightEligibleSlotsForCard(hand[index].value);
            playSound('select');
        }
        renderHand();
    }

    function clearSlotHighlights() {
        if (!pyramidBoardEl) return;
        pyramidBoardEl.querySelectorAll('.pyramid-slot').forEach(slot => {
            slot.classList.remove('slot-eligible-match');
        });
    }

    function setupSlotDropEvents(slotEl, r, c) {
        slotEl.addEventListener('dragover', (e) => {
            if (isGameOver) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            slotEl.classList.add('slot-drag-hover');
        });

        slotEl.addEventListener('dragleave', () => {
            slotEl.classList.remove('slot-drag-hover');
        });

        slotEl.addEventListener('drop', (e) => {
            if (isGameOver) return;
            e.preventDefault();
            slotEl.classList.remove('slot-drag-hover');
            const handIdxStr = e.dataTransfer.getData('text/plain');
            const handIdx = parseInt(handIdxStr, 10);
            if (!isNaN(handIdx) && handIdx >= 0 && handIdx < hand.length) {
                attemptPlaceCard(handIdx, r, c);
            }
        });
    }

    function handleSlotClick(r, c) {
        if (isGameOver) return;
        if (selectedHandIndex === null) {
            previewSlotEquations(r, c);
            return;
        }
        attemptPlaceCard(selectedHandIndex, r, c);
    }

    /**
     * Computes all valid operations and single-digit results for ordered pair (a, b)
     */
    function getOperationsForPair(a, b, allowedOps) {
        const results = [];

        if (allowedOps.includes('add')) {
            const sum = a + b;
            const digit = sum % 10;
            results.push({
                op: 'add',
                symbol: '+',
                label: 'Addition',
                result: digit,
                formula: `${a} + ${b} = ${sum}` + (sum >= 10 ? ` → ${digit}` : '')
            });
        }

        if (allowedOps.includes('sub')) {
            const diff = Math.abs(a - b);
            const larger = Math.max(a, b);
            const smaller = Math.min(a, b);
            results.push({
                op: 'sub',
                symbol: '−',
                label: 'Subtraction',
                result: diff,
                formula: `${larger} − ${smaller} = ${diff}`
            });
        }

        if (allowedOps.includes('mul')) {
            const prod = a * b;
            const digit = prod % 10;
            results.push({
                op: 'mul',
                symbol: '×',
                label: 'Multiplication',
                result: digit,
                formula: `${a} × ${b} = ${prod}` + (prod >= 10 ? ` → ${digit}` : '')
            });
        }

        if (allowedOps.includes('div')) {
            const larger = Math.max(a, b);
            const smaller = Math.min(a, b);
            if (smaller > 0 && larger % smaller === 0) {
                const quot = larger / smaller;
                const digit = quot % 10;
                results.push({
                    op: 'div',
                    symbol: '÷',
                    label: 'Division',
                    result: digit,
                    formula: `${larger} ÷ ${smaller} = ${quot}` + (quot >= 10 ? ` → ${digit}` : '')
                });
            } else if (smaller === 0 && larger > 0) {
                results.push({
                    op: 'div',
                    symbol: '÷',
                    label: 'Division',
                    result: 0,
                    formula: `0 ÷ ${larger} = 0`
                });
            }
        }

        return results;
    }

    /**
     * Evaluates all touching triangles (below, above-left, above-right) for candidate digit X at (r, c)
     */
    function evaluatePlacementAtSlot(r, c, candidateVal) {
        const allowedOps = getAllowedOps();
        const matchedOps = [];
        let hasAnyConstraint = false;

        // 1. Below triangle: (r-1, c) and (r-1, c+1) -> (r, c)
        if (r > 0 && pyramid[r - 1][c] && pyramid[r - 1][c + 1]) {
            hasAnyConstraint = true;
            const belowOps = getOperationsForPair(pyramid[r - 1][c].value, pyramid[r - 1][c + 1].value, allowedOps);
            const matches = belowOps.filter(op => op.result === candidateVal);
            if (matches.length === 0) {
                return {
                    valid: false,
                    reason: `${candidateVal} does not match any equation from supporting cards ${pyramid[r - 1][c].value} and ${pyramid[r - 1][c + 1].value}.`
                };
            }
            matchedOps.push(...matches);
        }

        // 2. Above-left triangle: (r, c-1) and X -> (r+1, c-1)
        if (r < baseSize - 1 && c > 0 && pyramid[r + 1][c - 1] && pyramid[r][c - 1]) {
            hasAnyConstraint = true;
            const targetP = pyramid[r + 1][c - 1].value;
            const siblingL = pyramid[r][c - 1].value;
            const leftOps = getOperationsForPair(siblingL, candidateVal, allowedOps);
            const matches = leftOps.filter(op => op.result === targetP);
            if (matches.length === 0) {
                return {
                    valid: false,
                    reason: `${candidateVal} cannot combine with left neighbor ${siblingL} to form parent ${targetP}.`
                };
            }
            matchedOps.push(...matches);
        }

        // 3. Above-right triangle: X and (r, c+1) -> (r+1, c)
        const maxColInRow = baseSize - r - 1;
        if (r < baseSize - 1 && c < maxColInRow && pyramid[r + 1][c] && pyramid[r][c + 1]) {
            hasAnyConstraint = true;
            const targetP = pyramid[r + 1][c].value;
            const siblingR = pyramid[r][c + 1].value;
            const rightOps = getOperationsForPair(candidateVal, siblingR, allowedOps);
            const matches = rightOps.filter(op => op.result === targetP);
            if (matches.length === 0) {
                return {
                    valid: false,
                    reason: `${candidateVal} cannot combine with right neighbor ${siblingR} to form parent ${targetP}.`
                };
            }
            matchedOps.push(...matches);
        }

        if (gameVersion === 'classic' && !hasAnyConstraint) {
            return { valid: false, reason: 'Supporting cards underneath are missing.' };
        }

        // Choose representative operation (preferring div > mul > add > sub for bonus weighting)
        const priority = { div: 4, mul: 3, add: 2, sub: 1 };
        matchedOps.sort((a, b) => (priority[b.op] || 0) - (priority[a.op] || 0));

        return {
            valid: true,
            primaryOp: matchedOps[0] || { op: 'add', symbol: '+', label: 'Deduction', formula: `Placed ${candidateVal}` },
            matchedOps
        };
    }

    /**
     * Finds all valid digits 0..9 for slot (r, c) based on all currently filled triangles
     */
    function getValidDigitsForSlot(r, c) {
        const validDigits = [];
        for (let d = 0; d <= 9; d++) {
            const evalRes = evaluatePlacementAtSlot(r, c, d);
            if (evalRes.valid) {
                validDigits.push({ digit: d, evalRes });
            }
        }
        return validDigits;
    }

    /**
     * Displays candidate equations / deduction clues in the preview panel
     */
    function previewSlotEquations(r, c) {
        if (!equationPreviewEl) return;
        const allowedOps = getAllowedOps();

        // In classic mode, preview direct operations from below
        if (gameVersion === 'classic') {
            if (r === 0 || !pyramid[r - 1][c] || !pyramid[r - 1][c + 1]) return;
            const leftVal = pyramid[r - 1][c].value;
            const rightVal = pyramid[r - 1][c + 1].value;
            const validOps = getOperationsForPair(leftVal, rightVal, allowedOps);

            equationPreviewEl.innerHTML = `
                <div class="preview-header">
                    <strong>Row ${r + 1}, Slot ${c + 1} Equations</strong>
                    <span class="preview-base-digits">(Base: ${leftVal} and ${rightVal})</span>
                </div>
                <div class="preview-formulas-list">
                    ${validOps.map(op => `
                        <span class="formula-chip formula-${op.op}">
                            <strong>${op.formula}</strong> (Target Card: <strong>${op.result}</strong>)
                        </span>
                    `).join('')}
                </div>
            `;
            return;
        }

        // In Missing Pieces Puzzle mode, show deduction clues from below AND above
        const clues = [];
        if (r > 0 && pyramid[r - 1][c] && pyramid[r - 1][c + 1]) {
            const a = pyramid[r - 1][c].value;
            const b = pyramid[r - 1][c + 1].value;
            clues.push(`Below (${a}, ${b})`);
        }
        if (r < baseSize - 1 && c > 0 && pyramid[r + 1][c - 1] && pyramid[r][c - 1]) {
            clues.push(`Parent ${pyramid[r + 1][c - 1].value} &amp; Left ${pyramid[r][c - 1].value}`);
        }
        const maxColInRow = baseSize - r - 1;
        if (r < baseSize - 1 && c < maxColInRow && pyramid[r + 1][c] && pyramid[r][c + 1]) {
            clues.push(`Parent ${pyramid[r + 1][c].value} &amp; Right ${pyramid[r][c + 1].value}`);
        }

        const validDigits = getValidDigitsForSlot(r, c);

        if (clues.length === 0) {
            equationPreviewEl.innerHTML = `
                <div class="preview-header">
                    <strong>Row ${r + 1}, Slot ${c + 1}</strong>
                </div>
                <div class="preview-placeholder">Place neighboring cards first to narrow down constraints for this slot.</div>
            `;
            return;
        }

        equationPreviewEl.innerHTML = `
            <div class="preview-header">
                <strong>Row ${r + 1}, Slot ${c + 1} Clues</strong>
                <span class="preview-base-digits">(${clues.join(' | ')})</span>
            </div>
            <div class="preview-formulas-list">
                ${validDigits.length > 0 ? validDigits.map(item => `
                    <span class="formula-chip formula-${item.evalRes.primaryOp.op}">
                        Fits: <strong>${item.digit}</strong> (${item.evalRes.primaryOp.formula})
                    </span>
                `).join('') : '<span class="formula-chip formula-error">No digits 0-9 satisfy all current neighbors! Try adjusting a placed card.</span>'}
            </div>
        `;
    }

    function clearEquationPreview() {
        if (!equationPreviewEl) return;
        equationPreviewEl.innerHTML = `
            <div class="preview-placeholder">
                ${gameVersion === 'missing'
                    ? 'Hover over or select any "?" slot to inspect arithmetic clues from surrounding cards.'
                    : 'Hover over or select an unlocked pyramid slot to inspect its candidate mathematical equations.'}
            </div>
        `;
    }

    function highlightEligibleSlotsForCard(cardValue) {
        if (!pyramidBoardEl) return;
        const slots = pyramidBoardEl.querySelectorAll('.pyramid-slot.slot-unlocked');
        slots.forEach(slot => {
            const r = parseInt(slot.getAttribute('data-row'), 10);
            const c = parseInt(slot.getAttribute('data-col'), 10);
            const evalRes = evaluatePlacementAtSlot(r, c, cardValue);
            slot.classList.toggle('slot-eligible-match', evalRes.valid);
        });
    }

    /**
     * Attempts to place a card from hand onto (r, c)
     */
    function attemptPlaceCard(handIndex, r, c) {
        if (isGameOver || pyramid[r][c] !== null) return;
        attemptsCount++;
        const card = hand[handIndex];
        const evalRes = evaluatePlacementAtSlot(r, c, card.value);

        if (evalRes.valid) {
            movesCount++;
            combo++;
            if (combo > maxCombo) maxCombo = combo;

            const primaryOp = evalRes.primaryOp;
            if (operationsCount[primaryOp.op] !== undefined) {
                operationsCount[primaryOp.op]++;
            }

            const rowPoints = BASE_POINTS_BY_ROW[r] || 150;
            const opBonus = primaryOp.op === 'mul' ? 50 : (primaryOp.op === 'div' ? 75 : 0);
            const comboMultiplier = combo >= 4 ? 2.0 : (combo >= 2 ? 1.5 : 1.0);
            const earnedPoints = Math.round(((gameVersion === 'missing' ? 200 : rowPoints) + opBonus) * comboMultiplier);
            score += earnedPoints;

            // Annotate card for puzzle tracking & undo
            card.isFixed = false;
            card.placedPoints = earnedPoints;
            card.placedOp = primaryOp.op;

            pyramid[r][c] = card;
            hand.splice(handIndex, 1);

            // In Classic mode, replace card from deck
            let replacedFromDeck = false;
            if (gameVersion === 'classic' && deck.length > 0) {
                hand.push(deck.pop());
                replacedFromDeck = true;
            }

            moveHistory.push({
                card: card,
                row: r,
                col: c,
                op: primaryOp.op,
                points: earnedPoints,
                replacedFromDeck: replacedFromDeck
            });

            selectedHandIndex = null;
            playSound('success');
            showFloatNotification(`+${earnedPoints} pts! (${primaryOp.formula})`, 'success');

            renderPyramidBoard();
            renderHand();
            renderDeckAndDiscard();
            updateDashboard();
            checkGameCompletion();
        } else {
            combo = 0;
            score = Math.max(0, score - 25);
            playSound('error');
            showFloatNotification(evalRes.reason || 'Invalid move!', 'error');
            updateDashboard();
        }
    }

    /**
     * In Missing Pieces Puzzle mode, clicking a player-placed card returns it to hand
     */
    function returnPuzzleCardToHand(r, c) {
        if (gameVersion !== 'missing' || isGameOver) return;
        const card = pyramid[r][c];
        if (!card || card.isFixed) return;

        // Deduct points earned by this card so player cannot farm score
        if (card.placedPoints) {
            score = Math.max(0, score - card.placedPoints);
        }
        if (card.placedOp && operationsCount[card.placedOp] > 0) {
            operationsCount[card.placedOp]--;
        }

        // Remove matching entry from moveHistory if present
        for (let i = moveHistory.length - 1; i >= 0; i--) {
            if (moveHistory[i].card.id === card.id) {
                moveHistory.splice(i, 1);
                break;
            }
        }

        pyramid[r][c] = null;
        hand.push(card);
        selectedHandIndex = null;

        playSound('undo');
        showFloatNotification(`Returned ${card.value} from Row ${r + 1}, Slot ${c + 1} to your hand.`, 'info');

        renderPyramidBoard();
        renderHand();
        updateDashboard();
    }

    function undoLastMove() {
        if (moveHistory.length === 0 || isGameOver) {
            showFloatNotification('No moves to undo.', 'info');
            return;
        }

        const lastMove = moveHistory.pop();
        pyramid[lastMove.row][lastMove.col] = null;

        score = Math.max(0, score - lastMove.points);
        if (operationsCount[lastMove.op] > 0) {
            operationsCount[lastMove.op]--;
        }

        hand.push(lastMove.card);

        if (gameVersion === 'classic' && lastMove.replacedFromDeck && hand.length > HAND_SIZE_CLASSIC) {
            const extraCard = hand.splice(hand.length - 2, 1)[0];
            deck.push(extraCard);
        }

        selectedHandIndex = null;
        playSound('undo');
        showFloatNotification('Move undone.', 'info');

        renderPyramidBoard();
        renderHand();
        renderDeckAndDiscard();
        updateDashboard();
    }

    function handleDrawOrRecycle() {
        if (gameVersion === 'missing' || isGameOver) return;

        if (deck.length === 0) {
            if (discardPile.length > 0) {
                deck = shuffle(discardPile);
                discardPile = [];
                playSound('draw');
                showFloatNotification('Discard pile reshuffled into Draw Pile!', 'info');
            } else {
                showFloatNotification('No cards remaining in deck or discard pile!', 'warning');
                return;
            }
        }

        if (selectedHandIndex !== null && selectedHandIndex < hand.length) {
            const discardedCard = hand.splice(selectedHandIndex, 1)[0];
            discardPile.push(discardedCard);
            selectedHandIndex = null;
            if (deck.length > 0) hand.push(deck.pop());
            playSound('draw');
            showFloatNotification(`Discarded ${discardedCard.value} and drew a new card.`, 'info');
        } else if (hand.length > 0 && deck.length > 0) {
            const discarded = hand.shift();
            discardPile.push(discarded);
            hand.push(deck.pop());
            playSound('draw');
            showFloatNotification('Hand cycled: drew 1 card.', 'info');
        }

        renderHand();
        renderDeckAndDiscard();
        updateDashboard();
    }

    function renderDeckAndDiscard() {
        if (drawPileCountEl) {
            drawPileCountEl.textContent = `${deck.length} Cards`;
        }
        if (discardPileTopEl) {
            discardPileTopEl.innerHTML = '';
            if (discardPile.length > 0) {
                const topCard = discardPile[discardPile.length - 1];
                discardPileTopEl.appendChild(createCardElement(topCard, false, false, false));
            } else {
                discardPileTopEl.innerHTML = '<span class="empty-pile-label">Empty</span>';
            }
        }
    }

    function updateDashboard() {
        if (scoreValueEl) scoreValueEl.textContent = score.toLocaleString();

        if (timerValueEl) {
            const mins = Math.floor(timerSeconds / 60);
            const secs = timerSeconds % 60;
            timerValueEl.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }

        if (accuracyValueEl) {
            const acc = attemptsCount > 0 ? Math.round((movesCount / attemptsCount) * 100) : 100;
            accuracyValueEl.textContent = `${acc}%`;
        }

        if (progressValueEl) {
            let filledByPlayer = 0;
            if (gameVersion === 'classic') {
                for (let r = 1; r < baseSize; r++) {
                    for (let c = 0; c < baseSize - r; c++) {
                        if (pyramid[r][c] !== null) filledByPlayer++;
                    }
                }
            } else {
                for (let r = 0; r < baseSize; r++) {
                    for (let c = 0; c < baseSize - r; c++) {
                        if (pyramid[r][c] !== null && !pyramid[r][c].isFixed) filledByPlayer++;
                    }
                }
            }
            progressValueEl.textContent = `${filledByPlayer} / ${totalTargets}`;
        }

        if (comboValueEl) {
            comboValueEl.textContent = combo > 1 ? `${combo}x Combo!` : '1x';
            comboValueEl.classList.toggle('combo-active', combo > 1);
        }

        if (opAddCountEl) opAddCountEl.textContent = operationsCount.add;
        if (opSubCountEl) opSubCountEl.textContent = operationsCount.sub;
        if (opMulCountEl) opMulCountEl.textContent = operationsCount.mul;
        if (opDivCountEl) opDivCountEl.textContent = operationsCount.div;
    }

    /**
     * Smart Hint Assistant for both Classic Builder and Missing Pieces Puzzle
     */
    function provideHint() {
        if (isGameOver) return;
        score = Math.max(0, score - 50);
        updateDashboard();

        if (gameVersion === 'classic') {
            let foundPlay = null;
            for (let hIdx = 0; hIdx < hand.length; hIdx++) {
                const cardVal = hand[hIdx].value;
                for (let r = 1; r < baseSize; r++) {
                    for (let c = 0; c < baseSize - r; c++) {
                        if (pyramid[r][c] === null && isSlotUnlockedClassic(r, c)) {
                            const evalRes = evaluatePlacementAtSlot(r, c, cardVal);
                            if (evalRes.valid) {
                                foundPlay = { handIndex: hIdx, row: r, col: c, formula: evalRes.primaryOp.formula };
                                break;
                            }
                        }
                    }
                    if (foundPlay) break;
                }
                if (foundPlay) break;
            }

            if (foundPlay) {
                selectHandCard(foundPlay.handIndex);
                flashHintSlot(foundPlay.row, foundPlay.col);
                playSound('hint');
                showFloatNotification(`Hint: Play ${hand[foundPlay.handIndex].value} onto Row ${foundPlay.row + 1}, Slot ${foundPlay.col + 1} (${foundPlay.formula})`, 'info');
            } else {
                playSound('error');
                showFloatNotification('No legal moves in your current hand! Click Draw Pile to cycle a card.', 'warning');
            }
        } else {
            // Missing Pieces mode: match empty slot's puzzleSolution against cards in hand
            let foundPlay = null;
            for (let r = 0; r < baseSize; r++) {
                for (let c = 0; c < baseSize - r; c++) {
                    if (pyramid[r][c] === null) {
                        const expectedVal = puzzleSolution[r][c];
                        const hIdx = hand.findIndex(card => card.value === expectedVal);
                        if (hIdx !== -1) {
                            const evalRes = evaluatePlacementAtSlot(r, c, expectedVal);
                            if (evalRes.valid) {
                                foundPlay = { handIndex: hIdx, row: r, col: c, val: expectedVal };
                                break;
                            }
                        }
                    }
                }
                if (foundPlay) break;
            }

            if (foundPlay) {
                selectHandCard(foundPlay.handIndex);
                flashHintSlot(foundPlay.row, foundPlay.col);
                playSound('hint');
                showFloatNotification(`Hint: Card ${foundPlay.val} fits Row ${foundPlay.row + 1}, Slot ${foundPlay.col + 1}!`, 'info');
                return;
            }

            // If no direct solution card was found in hand, check if a placed puzzle card is occupying another slot's needed value
            for (let r = 0; r < baseSize; r++) {
                for (let c = 0; c < baseSize - r; c++) {
                    const card = pyramid[r][c];
                    if (card && !card.isFixed && card.value !== puzzleSolution[r][c]) {
                        flashHintSlot(r, c);
                        playSound('hint');
                        showFloatNotification(`Hint: The ${card.value} at Row ${r + 1}, Slot ${c + 1} may belong in another missing spot! Click it to return it to your hand.`, 'warning');
                        return;
                    }
                }
            }

            playSound('error');
            showFloatNotification('Click any player-placed card to rearrange if needed.', 'info');
        }
    }

    function flashHintSlot(r, c) {
        if (!pyramidBoardEl) return;
        const targetSlot = pyramidBoardEl.querySelector(`.pyramid-slot[data-row="${r}"][data-col="${c}"]`);
        if (targetSlot) {
            targetSlot.classList.add('slot-hint-highlight');
            setTimeout(() => targetSlot.classList.remove('slot-hint-highlight'), 3500);
        }
    }

    /**
     * Checks if every slot is filled and mathematically valid across the full pyramid
     */
    function checkGameCompletion() {
        for (let r = 0; r < baseSize; r++) {
            for (let c = 0; c < baseSize - r; c++) {
                if (pyramid[r][c] === null) return;
            }
        }

        // Verify full pyramid arithmetic consistency
        const allowedOps = getAllowedOps();
        for (let r = 1; r < baseSize; r++) {
            for (let c = 0; c < baseSize - r; c++) {
                const a = pyramid[r - 1][c].value;
                const b = pyramid[r - 1][c + 1].value;
                const target = pyramid[r][c].value;
                const ops = getOperationsForPair(a, b, allowedOps);
                if (!ops.some(op => op.result === target)) {
                    showFloatNotification(`Row ${r + 1}, Slot ${c + 1} has an arithmetic mismatch! Click placed cards to adjust.`, 'error');
                    return;
                }
            }
        }

        // Victory!
        clearInterval(timerInterval);
        isGameOver = true;
        playSound('fanfare');

        const completionBonus = SUMMIT_BONUS_BY_BASE[baseSize] || 1500;
        score += completionBonus;
        updateDashboard();

        const accuracy = attemptsCount > 0 ? Math.round((movesCount / attemptsCount) * 100) : 100;
        const timeUsed = gameMode === 'speedrun'
            ? (SPEEDRUN_LIMIT_BY_BASE[baseSize] - timerSeconds)
            : timerSeconds;
        const stars = calculateStars(score, accuracy, timeUsed);
        const rankTitle = getRankTitle(stars, score);

        const versionLabel = gameVersion === 'missing' ? 'Puzzle' : 'Builder';
        saveToLeaderboard({
            version: `${versionLabel} (${baseSize}-Base)`,
            score: score,
            accuracy: accuracy,
            time: timeUsed,
            date: new Date().toLocaleDateString()
        });

        const victoryScoreEl = document.getElementById('victory-final-score');
        const victoryTimeEl = document.getElementById('victory-final-time');
        const victoryAccuracyEl = document.getElementById('victory-final-accuracy');
        const victoryStarsEl = document.getElementById('victory-stars-display');
        const victoryRankEl = document.getElementById('victory-rank-title');
        const victorySubtitleEl = document.getElementById('victory-subtitle-text');

        if (victoryScoreEl) victoryScoreEl.textContent = score.toLocaleString();
        if (victoryTimeEl) {
            const mins = Math.floor(timeUsed / 60);
            const secs = timeUsed % 60;
            victoryTimeEl.textContent = `${mins}m ${secs}s`;
        }
        if (victoryAccuracyEl) victoryAccuracyEl.textContent = `${accuracy}%`;
        if (victoryStarsEl) victoryStarsEl.innerHTML = '&#9733;'.repeat(stars) + '&#9734;'.repeat(5 - stars);
        if (victoryRankEl) victoryRankEl.textContent = rankTitle;
        if (victorySubtitleEl) {
            const totalCards = (baseSize * (baseSize + 1)) / 2;
            victorySubtitleEl.textContent = gameVersion === 'missing'
                ? `You restored all missing cards to complete the ${totalCards}-card (${baseSize}-base) pyramid!`
                : `Congratulations! You constructed the entire ${totalCards}-card (${baseSize}-base) mathematical pyramid!`;
        }

        openModal(victoryModalEl);
    }

    function calculateStars(finalScore, accuracy, seconds) {
        let stars = 3;
        if (accuracy >= 85) stars++;
        if (accuracy >= 95 && finalScore >= 4000) stars = 5;
        if (seconds < 140 && stars < 5) stars++;
        if (accuracy < 60 && stars > 1) stars--;
        return Math.max(1, Math.min(5, stars));
    }

    function getRankTitle(stars, finalScore) {
        if (stars === 5 && finalScore >= 5500) return 'Grand Pyramath Master';
        if (stars >= 4) return 'Pyramid Logic Architect';
        if (stars >= 3) return 'Journeyman Mathematician';
        if (stars >= 2) return 'Junior Number Solver';
        return 'Apprentice Builder';
    }

    function saveToLeaderboard(entry) {
        let scores = [];
        try {
            const saved = localStorage.getItem('pyramath_a14_leaderboard');
            if (saved) scores = JSON.parse(saved);
        } catch (e) {
            scores = [];
        }

        scores.push(entry);
        scores.sort((a, b) => b.score - a.score);
        scores = scores.slice(0, 6);

        try {
            localStorage.setItem('pyramath_a14_leaderboard', JSON.stringify(scores));
        } catch (e) {}

        renderLeaderboard(scores);
    }

    function loadLeaderboard() {
        let scores = [];
        try {
            const saved = localStorage.getItem('pyramath_a14_leaderboard');
            if (saved) scores = JSON.parse(saved);
        } catch (e) {
            scores = [];
        }
        renderLeaderboard(scores);
    }

    function renderLeaderboard(scores) {
        const tableBody = document.getElementById('leaderboard-tbody');
        if (!tableBody) return;
        tableBody.innerHTML = '';

        if (!scores || scores.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="empty-leaderboard">No recorded games yet. Complete a 5, 6, or 7-base pyramid to set a record!</td></tr>';
            return;
        }

        scores.forEach((item, index) => {
            const tr = document.createElement('tr');
            const mins = Math.floor(item.time / 60);
            const secs = item.time % 60;
            tr.innerHTML = `
                <td><strong>#${index + 1}</strong></td>
                <td>${item.version || 'Classic'}</td>
                <td><strong>${item.score.toLocaleString()}</strong></td>
                <td>${item.accuracy}%</td>
                <td>${mins}m ${secs}s</td>
                <td>${item.date}</td>
            `;
            tableBody.appendChild(tr);
        });
    }

    function clearLeaderboard() {
        if (confirm('Clear the Assignment 14 high score leaderboard?')) {
            try {
                localStorage.removeItem('pyramath_a14_leaderboard');
            } catch (e) {}
            loadLeaderboard();
        }
    }

    function showFloatNotification(message, type = 'info') {
        const notifContainer = document.getElementById('game-notifications');
        if (!notifContainer) return;

        const notif = document.createElement('div');
        notif.className = `game-notification notif-${type}`;
        notif.textContent = message;

        notifContainer.appendChild(notif);
        setTimeout(() => {
            notif.classList.add('notif-fadeout');
            setTimeout(() => notif.remove(), 400);
        }, 2800);
    }

    function initAudioContext() {
        if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AudioContextClass();
        }
    }

    function playSound(soundType) {
        if (isMuted) return;
        try {
            initAudioContext();
            if (!audioCtx) return;
            if (audioCtx.state === 'suspended') audioCtx.resume();
            const now = audioCtx.currentTime;

            if (soundType === 'select') {
                playTone(523.25, 'sine', 0.08, now);
            } else if (soundType === 'success') {
                playTone(523.25, 'sine', 0.1, now);
                playTone(659.25, 'sine', 0.1, now + 0.08);
                playTone(783.99, 'sine', 0.18, now + 0.16);
            } else if (soundType === 'error') {
                playTone(180, 'sawtooth', 0.18, now);
            } else if (soundType === 'draw') {
                playTone(440, 'triangle', 0.08, now);
            } else if (soundType === 'hint') {
                playTone(600, 'sine', 0.1, now);
                playTone(800, 'sine', 0.15, now + 0.1);
            } else if (soundType === 'undo') {
                playTone(350, 'sine', 0.12, now);
            } else if (soundType === 'fanfare') {
                playTone(523.25, 'triangle', 0.18, now);
                playTone(659.25, 'triangle', 0.18, now + 0.15);
                playTone(783.99, 'triangle', 0.22, now + 0.3);
                playTone(1046.50, 'sine', 0.5, now + 0.45);
            }
        } catch (e) {}
    }

    function playTone(freq, type, duration, startTime) {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.12, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
    }

    function toggleMute() {
        isMuted = !isMuted;
        try {
            localStorage.setItem('pyramath_muted', isMuted ? 'true' : 'false');
        } catch (e) {}
        updateMuteButtonDisplay();
    }

    function loadAudioPreference() {
        try {
            const saved = localStorage.getItem('pyramath_muted');
            if (saved === 'true') isMuted = true;
        } catch (e) {}
        updateMuteButtonDisplay();
    }

    function updateMuteButtonDisplay() {
        if (!muteToggleBtnEl) return;
        if (isMuted) {
            muteToggleBtnEl.innerHTML = '&#128263; Sound: Off';
            muteToggleBtnEl.classList.add('btn-muted');
        } else {
            muteToggleBtnEl.innerHTML = '&#128266; Sound: On';
            muteToggleBtnEl.classList.remove('btn-muted');
        }
    }

    function openModal(modalEl) {
        if (!modalEl) return;
        modalEl.style.display = 'flex';
        modalEl.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeModal(modalEl) {
        if (!modalEl) return;
        modalEl.style.display = 'none';
        modalEl.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

})();
