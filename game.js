/**
 * COP4813 Web Systems - Assignment 13: Educational Game (Pyramath)
 * Student: Dakota Freed
 * 
 * Game Engine & Client Logic:
 *  - Implements the Pyramath mathematical pyramid building game
 *  - 15-card pyramid structure (5-4-3-2-1) with foundation and upper rows
 *  - Real-time arithmetic verification engine supporting +, −, ×, ÷ with single-digit ones-place rules
 *  - Dual interaction models: HTML5 Drag-and-Drop + Click/Tap selection (100% mobile touch friendly)
 *  - Performance measurement dashboard: Score, Accuracy %, Elapsed Time, Operations Count, Stars Rating
 *  - Multi-difficulty modes: Standard Pyramath, Novice (Add/Sub only), Speed Run (3-Min Challenge)
 *  - Educational assistive tools: Real-time Equation Preview, Hint Assistant, Undo Move
 *  - Synthesized Web Audio API sound effects with mute toggle
 *  - Persistent High Scores leaderboard stored in localStorage
 */

(function () {
    'use strict';

    // Game Configuration
    const ROWS_COUNT = 5; // 5 rows: row 1 (5 cards) down to row 5 (1 card)
    const CARDS_PER_ROW = [5, 4, 3, 2, 1]; // Row 1 = base (index 0), Row 5 = peak (index 4)
    const HAND_SIZE = 4;
    const DECK_COPIES_PER_DIGIT = 6; // 0-9 x 6 = 60 cards
    const BASE_POINTS_BY_ROW = [0, 100, 200, 400, 1000]; // Points for rows 1 to 5

    // Game State
    let deck = [];
    let hand = [];
    let discardPile = [];
    let pyramid = []; // Array of 5 rows, each row has array of card objects or null
    let score = 0;
    let movesCount = 0;
    let attemptsCount = 0;
    let combo = 0;
    let maxCombo = 0;
    let operationsCount = { add: 0, sub: 0, mul: 0, div: 0 };
    let gameMode = 'standard'; // 'standard', 'novice', 'speedrun'
    let isGameOver = false;
    let isPaused = false;
    let timerSeconds = 0;
    let timerInterval = null;
    let speedRunLimitSeconds = 180; // 3 minutes for speed run
    let selectedHandIndex = null;
    let draggedHandIndex = null;
    let moveHistory = []; // Stack for undo
    let isMuted = false;

    // Web Audio Context
    let audioCtx = null;

    // DOM Elements Cache
    let pyramidBoardEl;
    let handCardsEl;
    let drawPileBtnEl;
    let drawPileCountEl;
    let discardPileTopEl;
    let scoreValueEl;
    let timerValueEl;
    let accuracyValueEl;
    let progressValueEl;
    let comboValueEl;
    let opAddCountEl;
    let opSubCountEl;
    let opMulCountEl;
    let opDivCountEl;
    let equationPreviewEl;
    let victoryModalEl;
    let rulesModalEl;
    let designModalEl;
    let muteToggleBtnEl;

    // Initialize application when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGameApp);
    } else {
        initGameApp();
    }

    /**
     * Initializes the game application
     */
    function initGameApp() {
        cacheDomElements();
        loadAudioPreference();
        attachEventListeners();
        loadLeaderboard();
        startNewGame();
    }

    /**
     * Caches frequently referenced DOM nodes
     */
    function cacheDomElements() {
        pyramidBoardEl = document.getElementById('pyramid-board');
        handCardsEl = document.getElementById('hand-cards-container');
        drawPileBtnEl = document.getElementById('draw-pile-btn');
        drawPileCountEl = document.getElementById('draw-pile-count');
        discardPileTopEl = document.getElementById('discard-pile-top');
        scoreValueEl = document.getElementById('stat-score-value');
        timerValueEl = document.getElementById('stat-timer-value');
        accuracyValueEl = document.getElementById('stat-accuracy-value');
        progressValueEl = document.getElementById('stat-progress-value');
        comboValueEl = document.getElementById('stat-combo-value');
        opAddCountEl = document.getElementById('op-count-add');
        opSubCountEl = document.getElementById('op-count-sub');
        opMulCountEl = document.getElementById('op-count-mul');
        opDivCountEl = document.getElementById('op-count-div');
        equationPreviewEl = document.getElementById('equation-preview-box');
        victoryModalEl = document.getElementById('victory-modal');
        rulesModalEl = document.getElementById('rules-modal');
        designModalEl = document.getElementById('design-modal');
        muteToggleBtnEl = document.getElementById('mute-toggle-btn');
    }

    /**
     * Attaches interactive event listeners
     */
    function attachEventListeners() {
        // Draw / Recycle Pile Button
        if (drawPileBtnEl) {
            drawPileBtnEl.addEventListener('click', handleDrawOrRecycle);
        }

        // New Game & Mode Selector Buttons
        const newGameBtn = document.getElementById('btn-new-game');
        if (newGameBtn) {
            newGameBtn.addEventListener('click', () => startNewGame());
        }

        const modeSelector = document.getElementById('game-mode-select');
        if (modeSelector) {
            modeSelector.addEventListener('change', function () {
                gameMode = this.value;
                startNewGame();
            });
        }

        // Hint Button
        const hintBtn = document.getElementById('btn-hint');
        if (hintBtn) {
            hintBtn.addEventListener('click', provideHint);
        }

        // Undo Button
        const undoBtn = document.getElementById('btn-undo');
        if (undoBtn) {
            undoBtn.addEventListener('click', undoLastMove);
        }

        // Modal Controls
        const btnRules = document.getElementById('btn-view-rules');
        if (btnRules) {
            btnRules.addEventListener('click', () => openModal(rulesModalEl));
        }

        const btnCloseRules = document.getElementById('btn-close-rules');
        if (btnCloseRules) {
            btnCloseRules.addEventListener('click', () => closeModal(rulesModalEl));
        }

        const btnDesignDoc = document.getElementById('btn-view-design');
        if (btnDesignDoc) {
            btnDesignDoc.addEventListener('click', () => openModal(designModalEl));
        }

        const btnCloseDesign = document.getElementById('btn-close-design');
        if (btnCloseDesign) {
            btnCloseDesign.addEventListener('click', () => closeModal(designModalEl));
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

        // Audio Mute Toggle
        if (muteToggleBtnEl) {
            muteToggleBtnEl.addEventListener('click', toggleMute);
        }

        // Clear Leaderboard
        const btnClearLeaderboard = document.getElementById('btn-clear-leaderboard');
        if (btnClearLeaderboard) {
            btnClearLeaderboard.addEventListener('click', clearLeaderboard);
        }

        // Global Modal Dismissal via Click Outside & Escape Key
        window.addEventListener('click', (e) => {
            if (e.target === rulesModalEl) closeModal(rulesModalEl);
            if (e.target === designModalEl) closeModal(designModalEl);
            if (e.target === victoryModalEl) closeModal(victoryModalEl);
        });

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeModal(rulesModalEl);
                closeModal(designModalEl);
                closeModal(victoryModalEl);
            }
            // Keyboard shortcuts: 1-4 to select hand cards
            if (['1', '2', '3', '4'].includes(e.key)) {
                const idx = parseInt(e.key, 10) - 1;
                if (idx < hand.length) {
                    selectHandCard(idx);
                }
            }
        });
    }

    /**
     * Creates and shuffles the full Pyramath deck
     */
    function createDeck() {
        const newDeck = [];
        let idCounter = 1;
        for (let copy = 0; copy < DECK_COPIES_PER_DIGIT; copy++) {
            for (let digit = 0; digit <= 9; digit++) {
                newDeck.push({
                    id: `card_${idCounter++}`,
                    value: digit
                });
            }
        }
        return shuffle(newDeck);
    }

    /**
     * Fisher-Yates shuffle algorithm
     */
    function shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    /**
     * Starts or resets a game session
     */
    function startNewGame() {
        clearInterval(timerInterval);

        // Reset state
        deck = createDeck();
        hand = [];
        discardPile = [];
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

        // Initialize 5xN pyramid data structure
        pyramid = [];
        for (let r = 0; r < ROWS_COUNT; r++) {
            const rowCards = [];
            for (let c = 0; c < CARDS_PER_ROW[r]; c++) {
                rowCards.push(null);
            }
            pyramid.push(rowCards);
        }

        // Deal 5 foundation cards to Row 1 (row index 0)
        for (let c = 0; c < 5; c++) {
            pyramid[0][c] = deck.pop();
        }

        // Deal initial hand of 4 cards
        for (let i = 0; i < HAND_SIZE; i++) {
            if (deck.length > 0) {
                hand.push(deck.pop());
            }
        }

        // Start Timer
        if (gameMode === 'speedrun') {
            timerSeconds = speedRunLimitSeconds;
        } else {
            timerSeconds = 0;
        }
        startTimer();

        // Render everything
        renderPyramidBoard();
        renderHand();
        renderDeckAndDiscard();
        updateDashboard();
        clearEquationPreview();
    }

    /**
     * Starts the active timer loop
     */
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

    /**
     * Handles speed run timeout
     */
    function handleTimeOut() {
        clearInterval(timerInterval);
        isGameOver = true;
        playSound('defeat');
        alert("Time's up! Speed Run Challenge ended.");
        checkGameCompletion();
    }

    /**
     * Renders the interactive pyramid board
     */
    function renderPyramidBoard() {
        if (!pyramidBoardEl) return;
        pyramidBoardEl.innerHTML = '';

        // Render from top row (Peak = row index 4) down to base (Foundation = row index 0)
        for (let r = ROWS_COUNT - 1; r >= 0; r--) {
            const rowEl = document.createElement('div');
            rowEl.className = `pyramid-row pyramid-row-${r + 1}`;
            rowEl.setAttribute('data-row', r);

            const rowBadge = document.createElement('div');
            rowBadge.className = 'pyramid-row-label';
            rowBadge.textContent = r === 0 ? 'Row 1 (Base)' : (r === 4 ? 'Row 5 (Summit)' : `Row ${r + 1}`);
            rowEl.appendChild(rowBadge);

            const slotsGroup = document.createElement('div');
            slotsGroup.className = 'pyramid-slots-group';

            for (let c = 0; c < CARDS_PER_ROW[r]; c++) {
                const card = pyramid[r][c];
                const slotEl = document.createElement('div');
                slotEl.className = 'pyramid-slot';
                slotEl.setAttribute('data-row', r);
                slotEl.setAttribute('data-col', c);
                slotEl.setAttribute('tabindex', '0');

                if (card) {
                    slotEl.classList.add('slot-filled');
                    slotEl.appendChild(createCardElement(card, false, r === 0));
                } else {
                    // Check if slot is unlocked (both base cards underneath are filled)
                    const isUnlocked = isSlotUnlocked(r, c);
                    if (isUnlocked) {
                        slotEl.classList.add('slot-unlocked');
                        slotEl.setAttribute('aria-label', `Row ${r + 1}, Slot ${c + 1}: Unlocked. Drop or tap card here.`);
                        
                        // Show mathematical preview on hover/focus
                        slotEl.addEventListener('mouseenter', () => previewSlotEquations(r, c));
                        slotEl.addEventListener('mouseleave', clearEquationPreview);
                        slotEl.addEventListener('focus', () => previewSlotEquations(r, c));
                        slotEl.addEventListener('blur', clearEquationPreview);

                        // Click to place
                        slotEl.addEventListener('click', () => handleSlotClick(r, c));

                        // Drag and drop targets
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
    }

    /**
     * Checks if a pyramid slot is unlocked (has supporting cards underneath)
     */
    function isSlotUnlocked(r, c) {
        if (r === 0) return true; // Base row is always unlocked
        // Slot (r, c) requires (r-1, c) and (r-1, c+1) to be filled
        const baseLeft = pyramid[r - 1][c];
        const baseRight = pyramid[r - 1][c + 1];
        return baseLeft !== null && baseRight !== null;
    }

    /**
     * Generates a styled DOM element for a card
     */
    function createCardElement(card, isDraggable = false, isFoundation = false) {
        const cardEl = document.createElement('div');
        cardEl.className = `pyramid-card card-val-${card.value}`;
        if (isFoundation) cardEl.classList.add('card-foundation');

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

    /**
     * Renders the player's current hand
     */
    function renderHand() {
        if (!handCardsEl) return;
        handCardsEl.innerHTML = '';

        hand.forEach((card, idx) => {
            const cardWrapper = document.createElement('div');
            cardWrapper.className = 'hand-card-wrapper';
            if (idx === selectedHandIndex) {
                cardWrapper.classList.add('selected-hand-card');
            }

            const cardEl = createCardElement(card, true, false);

            // Drag Start & End
            cardEl.addEventListener('dragstart', (e) => {
                draggedHandIndex = idx;
                cardEl.classList.add('card-dragging');
                e.dataTransfer.setData('text/plain', idx.toString());
                e.dataTransfer.effectAllowed = 'move';
            });

            cardEl.addEventListener('dragend', () => {
                draggedHandIndex = null;
                cardEl.classList.remove('card-dragging');
            });

            // Click / Tap Selection
            cardWrapper.addEventListener('click', () => {
                selectHandCard(idx);
            });

            // Keyboard navigation
            cardWrapper.setAttribute('tabindex', '0');
            cardWrapper.setAttribute('role', 'button');
            cardWrapper.setAttribute('aria-label', `Card value ${card.value}, press Enter to select`);
            cardWrapper.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectHandCard(idx);
                }
            });

            cardWrapper.appendChild(cardEl);
            handCardsEl.appendChild(cardWrapper);
        });
    }

    /**
     * Selects or deselects a card in the player's hand
     */
    function selectHandCard(index) {
        if (selectedHandIndex === index) {
            selectedHandIndex = null;
            clearEquationPreview();
        } else {
            selectedHandIndex = index;
            highlightEligibleSlotsForCard(hand[index].value);
            playSound('select');
        }
        renderHand();
    }

    /**
     * Sets up HTML5 drag and drop events on an unlocked slot
     */
    function setupSlotDropEvents(slotEl, r, c) {
        slotEl.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            slotEl.classList.add('slot-drag-hover');
        });

        slotEl.addEventListener('dragleave', () => {
            slotEl.classList.remove('slot-drag-hover');
        });

        slotEl.addEventListener('drop', (e) => {
            e.preventDefault();
            slotEl.classList.remove('slot-drag-hover');
            const handIdxStr = e.dataTransfer.getData('text/plain');
            const handIdx = parseInt(handIdxStr, 10);
            if (!isNaN(handIdx) && handIdx >= 0 && handIdx < hand.length) {
                attemptPlaceCard(handIdx, r, c);
            }
        });
    }

    /**
     * Handles slot click when a card in hand is active
     */
    function handleSlotClick(r, c) {
        if (selectedHandIndex === null) {
            previewSlotEquations(r, c);
            return;
        }
        attemptPlaceCard(selectedHandIndex, r, c);
    }

    /**
     * Evaluates valid arithmetic operations for an unlocked slot
     */
    function getValidOperations(r, c) {
        if (r === 0) return [];
        const leftCard = pyramid[r - 1][c];
        const rightCard = pyramid[r - 1][c + 1];
        if (!leftCard || !rightCard) return [];

        const a = leftCard.value;
        const b = rightCard.value;
        const results = [];

        const allowedOps = gameMode === 'novice' ? ['add', 'sub'] : ['add', 'sub', 'mul', 'div'];

        // 1. Addition: (a + b) mod 10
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

        // 2. Subtraction: |a - b|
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

        // 3. Multiplication: (a * b) mod 10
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

        // 4. Division: larger / smaller if evenly divisible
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
            } else if (larger === 0 && smaller > 0) {
                results.push({
                    op: 'div',
                    symbol: '÷',
                    label: 'Division',
                    result: 0,
                    formula: `0 ÷ ${smaller} = 0`
                });
            }
        }

        return results;
    }

    /**
     * Displays candidate equations in the preview panel
     */
    function previewSlotEquations(r, c) {
        if (!equationPreviewEl || r === 0) return;
        const validOps = getValidOperations(r, c);
        if (validOps.length === 0) return;

        const leftVal = pyramid[r - 1][c].value;
        const rightVal = pyramid[r - 1][c + 1].value;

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
    }

    /**
     * Clears the mathematical equation preview panel
     */
    function clearEquationPreview() {
        if (!equationPreviewEl) return;
        equationPreviewEl.innerHTML = `
            <div class="preview-placeholder">
                Hover over or select an unlocked pyramid slot to inspect its candidate mathematical equations.
            </div>
        `;
    }

    /**
     * Highlights unlocked slots that can accept a specific card value
     */
    function highlightEligibleSlotsForCard(cardValue) {
        const slots = pyramidBoardEl.querySelectorAll('.pyramid-slot.slot-unlocked');
        slots.forEach(slot => {
            const r = parseInt(slot.getAttribute('data-row'), 10);
            const c = parseInt(slot.getAttribute('data-col'), 10);
            const validOps = getValidOperations(r, c);
            const isMatch = validOps.some(op => op.result === cardValue);
            slot.classList.toggle('slot-eligible-match', isMatch);
        });
    }

    /**
     * Attempts to place a card from the hand onto the specified slot
     */
    function attemptPlaceCard(handIndex, r, c) {
        attemptsCount++;
        const card = hand[handIndex];
        const validOps = getValidOperations(r, c);

        // Find matching operation
        const matchedOp = validOps.find(op => op.result === card.value);

        if (matchedOp) {
            // SUCCESSFUL MATHEMATICAL MOVE!
            movesCount++;
            combo++;
            if (combo > maxCombo) maxCombo = combo;

            // Track operation count
            operationsCount[matchedOp.op]++;

            // Calculate points
            const rowPoints = BASE_POINTS_BY_ROW[r];
            const opBonus = matchedOp.op === 'mul' ? 50 : (matchedOp.op === 'div' ? 75 : 0);
            const comboMultiplier = combo >= 4 ? 2.0 : (combo >= 2 ? 1.5 : 1.0);
            const earnedPoints = Math.round((rowPoints + opBonus) * comboMultiplier);
            score += earnedPoints;

            // Save to undo history
            moveHistory.push({
                card: card,
                handIndex: handIndex,
                row: r,
                col: c,
                operation: matchedOp,
                points: earnedPoints
            });

            // Update pyramid grid
            pyramid[r][c] = card;

            // Remove card from hand
            hand.splice(handIndex, 1);

            // Draw replacement card into hand if deck not empty
            if (deck.length > 0) {
                hand.push(deck.pop());
            }

            selectedHandIndex = null;

            // Play sound
            playSound('success');

            // Render feedback
            showFloatNotification(`+${earnedPoints} pts! (${matchedOp.formula})`, 'success');

            // Re-render
            renderPyramidBoard();
            renderHand();
            renderDeckAndDiscard();
            updateDashboard();

            // Check if pyramid is completed
            checkGameCompletion();
        } else {
            // INVALID MATHEMATICAL MOVE
            combo = 0; // Reset combo
            score = Math.max(0, score - 25); // Slight penalty
            playSound('error');
            showFloatNotification('Invalid move! Card value does not match any equation.', 'error');
            updateDashboard();
        }
    }

    /**
     * Undoes the most recent card placement
     */
    function undoLastMove() {
        if (moveHistory.length === 0) {
            showFloatNotification('No moves to undo.', 'info');
            return;
        }

        const lastMove = moveHistory.pop();
        // Remove card from pyramid
        pyramid[lastMove.row][lastMove.col] = null;

        // Restore score and operation count
        score = Math.max(0, score - lastMove.points);
        operationsCount[lastMove.operation.op]--;

        // Put card back in hand
        hand.push(lastMove.card);

        // If a card was drawn from deck to replace it, put top card back in deck
        if (hand.length > HAND_SIZE && deck.length < 55) {
            // return the extra card
            const returnedCard = hand.splice(HAND_SIZE, 1)[0];
            deck.push(returnedCard);
        }

        selectedHandIndex = null;
        playSound('undo');
        showFloatNotification('Move undone.', 'info');

        renderPyramidBoard();
        renderHand();
        renderDeckAndDiscard();
        updateDashboard();
    }

    /**
     * Handles drawing or recycling from the draw pile
     */
    function handleDrawOrRecycle() {
        if (deck.length === 0) {
            if (discardPile.length > 0) {
                // Reshuffle discard pile into deck
                deck = shuffle(discardPile);
                discardPile = [];
                playSound('shuffle');
                showFloatNotification('Discard pile reshuffled into Draw Pile!', 'info');
            } else {
                showFloatNotification('No cards remaining in deck or discard pile!', 'warning');
                return;
            }
        }

        // If player has a card selected in hand, discard it and draw a fresh card
        if (selectedHandIndex !== null && selectedHandIndex < hand.length) {
            const discardedCard = hand.splice(selectedHandIndex, 1)[0];
            discardPile.push(discardedCard);
            selectedHandIndex = null;

            if (deck.length > 0) {
                hand.push(deck.pop());
            }

            playSound('draw');
            showFloatNotification(`Discarded ${discardedCard.value} and drew a new card.`, 'info');
        } else {
            // If no hand card is selected, cycle the hand: discard first card, draw one
            if (hand.length > 0 && deck.length > 0) {
                const discarded = hand.shift();
                discardPile.push(discarded);
                hand.push(deck.pop());
                playSound('draw');
                showFloatNotification('Hand cycled: drew 1 card.', 'info');
            }
        }

        renderHand();
        renderDeckAndDiscard();
        updateDashboard();
    }

    /**
     * Renders deck count and discard pile top card
     */
    function renderDeckAndDiscard() {
        if (drawPileCountEl) {
            drawPileCountEl.textContent = `${deck.length} Cards`;
        }

        if (discardPileTopEl) {
            discardPileTopEl.innerHTML = '';
            if (discardPile.length > 0) {
                const topCard = discardPile[discardPile.length - 1];
                const cardEl = createCardElement(topCard, false, false);
                discardPileTopEl.appendChild(cardEl);
            } else {
                discardPileTopEl.innerHTML = '<span class="empty-pile-label">Empty</span>';
            }
        }
    }

    /**
     * Updates all metrics in the dashboard
     */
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
            // Count cards placed in upper rows (rows 1 to 4 in 0-indexed array = 10 cards)
            let upperPlaced = 0;
            for (let r = 1; r < ROWS_COUNT; r++) {
                for (let c = 0; c < CARDS_PER_ROW[r]; c++) {
                    if (pyramid[r][c] !== null) upperPlaced++;
                }
            }
            progressValueEl.textContent = `${upperPlaced} / 10`;
        }

        if (comboValueEl) {
            comboValueEl.textContent = combo > 1 ? `${combo}x Combo!` : '1x';
            comboValueEl.classList.toggle('combo-active', combo > 1);
        }

        // Operation counters
        if (opAddCountEl) opAddCountEl.textContent = operationsCount.add;
        if (opSubCountEl) opSubCountEl.textContent = operationsCount.sub;
        if (opMulCountEl) opMulCountEl.textContent = operationsCount.mul;
        if (opDivCountEl) opDivCountEl.textContent = operationsCount.div;
    }

    /**
     * Automatically calculates and provides a hint
     */
    function provideHint() {
        // Penalty for hint
        score = Math.max(0, score - 50);
        updateDashboard();

        // Find all legal plays
        let foundPlay = null;

        for (let hIdx = 0; hIdx < hand.length; hIdx++) {
            const cardVal = hand[hIdx].value;
            for (let r = 1; r < ROWS_COUNT; r++) {
                for (let c = 0; c < CARDS_PER_ROW[r]; c++) {
                    if (pyramid[r][c] === null && isSlotUnlocked(r, c)) {
                        const validOps = getValidOperations(r, c);
                        const match = validOps.find(op => op.result === cardVal);
                        if (match) {
                            foundPlay = { handIndex: hIdx, row: r, col: c, op: match };
                            break;
                        }
                    }
                }
                if (foundPlay) break;
            }
            if (foundPlay) break;
        }

        if (foundPlay) {
            // Highlight the card in hand
            selectHandCard(foundPlay.handIndex);

            // Highlight target slot
            const targetSlot = pyramidBoardEl.querySelector(`.pyramid-slot[data-row="${foundPlay.row}"][data-col="${foundPlay.col}"]`);
            if (targetSlot) {
                targetSlot.classList.add('slot-hint-highlight');
                setTimeout(() => targetSlot.classList.remove('slot-hint-highlight'), 3500);
            }

            playSound('hint');
            showFloatNotification(`Hint: Play card ${hand[foundPlay.handIndex].value} onto Row ${foundPlay.row + 1}, Slot ${foundPlay.col + 1} (${foundPlay.op.formula})`, 'info');
        } else {
            playSound('error');
            showFloatNotification('No moves available with your current hand! Click Draw/Recycle to get a new card.', 'warning');
        }
    }

    /**
     * Checks if the 15-card pyramid is completely built
     */
    function checkGameCompletion() {
        let isComplete = true;
        for (let r = 0; r < ROWS_COUNT; r++) {
            for (let c = 0; c < CARDS_PER_ROW[r]; c++) {
                if (pyramid[r][c] === null) {
                    isComplete = false;
                    break;
                }
            }
            if (!isComplete) break;
        }

        if (isComplete) {
            clearInterval(timerInterval);
            isGameOver = true;
            playSound('fanfare');

            // Summit Completion Bonus: +1,500 points
            score += 1500;
            updateDashboard();

            // Calculate Performance Rating
            const accuracy = attemptsCount > 0 ? Math.round((movesCount / attemptsCount) * 100) : 100;
            const stars = calculateStars(score, accuracy, timerSeconds);
            const rankTitle = getRankTitle(stars, score);

            // Save to Leaderboard
            saveToLeaderboard({
                name: 'Player',
                score: score,
                accuracy: accuracy,
                time: timerSeconds,
                mode: gameMode,
                date: new Date().toLocaleDateString()
            });

            // Populate Victory Modal
            const victoryScoreEl = document.getElementById('victory-final-score');
            const victoryTimeEl = document.getElementById('victory-final-time');
            const victoryAccuracyEl = document.getElementById('victory-final-accuracy');
            const victoryStarsEl = document.getElementById('victory-stars-display');
            const victoryRankEl = document.getElementById('victory-rank-title');

            if (victoryScoreEl) victoryScoreEl.textContent = score.toLocaleString();
            if (victoryTimeEl) {
                const mins = Math.floor(timerSeconds / 60);
                const secs = timerSeconds % 60;
                victoryTimeEl.textContent = `${mins}m ${secs}s`;
            }
            if (victoryAccuracyEl) victoryAccuracyEl.textContent = `${accuracy}%`;
            if (victoryStarsEl) victoryStarsEl.innerHTML = '&#9733;'.repeat(stars) + '&#9734;'.repeat(5 - stars);
            if (victoryRankEl) victoryRankEl.textContent = rankTitle;

            openModal(victoryModalEl);
        }
    }

    /**
     * Calculates 1-5 stars based on performance metrics
     */
    function calculateStars(finalScore, accuracy, seconds) {
        let stars = 3; // Baseline
        if (accuracy >= 85) stars++;
        if (accuracy >= 95 && finalScore >= 5000) stars = 5;
        if (seconds < 120 && stars < 5) stars++;
        if (accuracy < 60 && stars > 1) stars--;
        return Math.max(1, Math.min(5, stars));
    }

    /**
     * Determines rank title from performance
     */
    function getRankTitle(stars, finalScore) {
        if (stars === 5 && finalScore >= 6000) return 'Grand Pyramath Master';
        if (stars >= 4) return 'Pyramid Arithmetic Scholar';
        if (stars >= 3) return 'Journeyman Mathematician';
        if (stars >= 2) return 'Junior Number Architect';
        return 'Apprentice Builder';
    }

    /**
     * Leaderboard management using localStorage
     */
    function saveToLeaderboard(entry) {
        let scores = [];
        try {
            const saved = localStorage.getItem('pyramath_leaderboard');
            if (saved) scores = JSON.parse(saved);
        } catch (e) {
            scores = [];
        }

        scores.push(entry);
        scores.sort((a, b) => b.score - a.score);
        scores = scores.slice(0, 5); // Keep top 5

        try {
            localStorage.setItem('pyramath_leaderboard', JSON.stringify(scores));
        } catch (e) {
            console.warn('Could not save to localStorage:', e);
        }

        renderLeaderboard(scores);
    }

    function loadLeaderboard() {
        let scores = [];
        try {
            const saved = localStorage.getItem('pyramath_leaderboard');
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
            tableBody.innerHTML = '<tr><td colspan="5" class="empty-leaderboard">No recorded games yet. Complete the pyramid to claim your spot!</td></tr>';
            return;
        }

        scores.forEach((item, index) => {
            const tr = document.createElement('tr');
            const mins = Math.floor(item.time / 60);
            const secs = item.time % 60;
            tr.innerHTML = `
                <td><strong>#${index + 1}</strong></td>
                <td><strong>${item.score.toLocaleString()}</strong></td>
                <td>${item.accuracy}%</td>
                <td>${mins}m ${secs}s</td>
                <td>${item.date}</td>
            `;
            tableBody.appendChild(tr);
        });
    }

    function clearLeaderboard() {
        if (confirm('Are you sure you want to clear the high score leaderboard?')) {
            try {
                localStorage.removeItem('pyramath_leaderboard');
            } catch (e) {}
            loadLeaderboard();
        }
    }

    /**
     * Floating notification banner
     */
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

    /**
     * Synthesized Web Audio API sound effects
     */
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
            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }

            const now = audioCtx.currentTime;

            if (soundType === 'select') {
                playTone(523.25, 'sine', 0.08, now); // C5
            } else if (soundType === 'success') {
                // Happy major arpeggio: C5 -> E5 -> G5
                playTone(523.25, 'sine', 0.1, now);
                playTone(659.25, 'sine', 0.1, now + 0.08);
                playTone(783.99, 'sine', 0.18, now + 0.16);
            } else if (soundType === 'error') {
                // Low buzz
                playTone(180, 'sawtooth', 0.18, now);
            } else if (soundType === 'draw') {
                playTone(440, 'triangle', 0.08, now);
            } else if (soundType === 'hint') {
                playTone(600, 'sine', 0.1, now);
                playTone(800, 'sine', 0.15, now + 0.1);
            } else if (soundType === 'undo') {
                playTone(350, 'sine', 0.12, now);
            } else if (soundType === 'fanfare') {
                // Victorious fanfare chords
                playTone(523.25, 'triangle', 0.18, now);
                playTone(659.25, 'triangle', 0.18, now + 0.15);
                playTone(783.99, 'triangle', 0.22, now + 0.3);
                playTone(1046.50, 'sine', 0.5, now + 0.45);
            }
        } catch (e) {
            console.warn('Audio synthesis error:', e);
        }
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

    /**
     * Modal display helpers
     */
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
