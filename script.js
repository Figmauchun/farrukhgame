window.onerror = function(msg, url, lineNo, columnNo, error) {
    const debugLog = document.getElementById('debug-log');
    if (debugLog) {
        debugLog.style.display = 'block';
        debugLog.innerHTML += `<span style="color:red">XATO: ${msg} [L${lineNo}]</span><br>`;
    }
    return false;
};

const COLORS = [
    { name: 'КРАСНЫЙ', hex: '#FF3366' },
    { name: 'СИНИЙ', hex: '#00F2FF' },
    { name: 'ЗЕЛЕНЫЙ', hex: '#00FFAA' },
    { name: 'ЖЕЛТЫЙ', hex: '#FFDD00' },
    { name: 'ФИОЛЕТОВЫЙ', hex: '#7000FF' },
    { name: 'БЕЛЫЙ', hex: '#FFFFFF' }
];

let score = 0;
let highScore = 0;
try {
    highScore = localStorage.getItem('mindWarpHighScore') || 0;
} catch (e) {
    console.warn("LocalStorage access denied:", e);
}
let gameTimer;
let timeLeft = 100;
let difficultyFactor = 1;
let audioManager;

class AudioManager {
    constructor() {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.error("AudioContext not supported:", e);
        }
    }

    resume() {
        if (this.ctx.state === 'suspended') this.ctx.resume();
    }

    createOscillator(freq, type = 'sine') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        return { osc, gain };
    }

    playCorrect() {
        const { osc, gain } = this.createOscillator(440, 'sine');
        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
        osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.2);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playWrong() {
        const { osc, gain } = this.createOscillator(150, 'sawtooth');
        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);
        osc.frequency.linearRampToValueAtTime(40, this.ctx.currentTime + 0.5);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.5);
    }

    playClick() {
        const { osc, gain } = this.createOscillator(800, 'sine');
        gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.05);
    }

    playUnlock() {
        const { osc, gain } = this.createOscillator(200, 'triangle');
        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 1);
        osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 1);
        osc.start();
        osc.stop(this.ctx.currentTime + 1);
    }
}

// Elements
const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const gameOverScreen = document.getElementById('game-over-screen');
// startBtn is not used in the current index.html
const restartBtn = document.getElementById('restart-btn');
const targetWord = document.getElementById('target-word');
const optionsGrid = document.getElementById('options-grid');
const currentScoreEl = document.getElementById('current-score');
const finalScoreEl = document.getElementById('final-score');
const bestScoreEl = document.getElementById('best-score');
const recordScoreEl = document.getElementById('record-score');
const timerBar = document.getElementById('timer-bar');

const matrixScreen = document.getElementById('matrix-screen');
const matrixGrid = document.getElementById('matrix-grid');
const matrixLevelEl = document.getElementById('matrix-level');
const matrixScoreEl = document.getElementById('matrix-score');
const matrixTimerBar = document.getElementById('matrix-timer-bar');
const matrixHint = document.getElementById('matrix-hint');

// Game Selection Elements
const mindwarpBtn = document.getElementById('start-mindwarp');
const decoderBtn = document.getElementById('start-decoder');
const decoderScreen = document.getElementById('decoder-screen');
const decoderOptions = document.getElementById('decoder-options');
const sequenceDisplay = document.getElementById('sequence-display');
const inputZone = document.getElementById('input-zone');
const decoderStatus = document.getElementById('decoder-status');
const decoderScoreEl = document.getElementById('decoder-score');
const stabilityBar = document.getElementById('stability-bar');

let currentGame = 'mindwarp'; 
let decoderSequence = [];
let userSequence = [];
let decoderActive = false;
const DECODER_SYMBOLS = ['Δ', 'Ω', 'Ψ', 'Σ', 'Φ', 'Ξ'];

// Singularity Elements
const unlockArea = document.getElementById('unlock-area');
const singularityBtn = document.getElementById('singularity-btn');
const singularityScreen = document.getElementById('singularity-screen');
const exitSingularity = document.getElementById('exit-singularity');
const sCanvas = document.getElementById('singularity-canvas');
const sCtx = sCanvas ? sCanvas.getContext('2d') : null;
const evolutionVal = document.getElementById('total-evolution-val');

let matrixSequence = [];
let matrixUserSequence = [];
let matrixLevel = 1;
let matrixGridSize = 3;
let matrixTilesToRemember = 3;
let matrixInputActive = false;

// Init
bestScoreEl.textContent = highScore;
showPanel(startScreen);

// Event Listeners
mindwarpBtn.addEventListener('click', () => {
    if (!audioManager) audioManager = new AudioManager();
    audioManager.resume();
    audioManager.playClick();
    currentGame = 'mindwarp';
    startGame();
});

decoderBtn.addEventListener('click', () => {
    if (!audioManager) audioManager = new AudioManager();
    audioManager.resume();
    audioManager.playClick();
    currentGame = 'decoder';
    startDecoder();
});

const matrixBtn = document.getElementById('start-matrix');
matrixBtn.addEventListener('click', () => {
    if (!audioManager) audioManager = new AudioManager();
    audioManager.resume();
    audioManager.playClick();
    currentGame = 'matrix';
    startMatrix();
});

restartBtn.addEventListener('click', () => {
    audioManager.playClick();
    if (currentGame === 'mindwarp') startGame();
    else if (currentGame === 'decoder') startDecoder();
    else startMatrix();
});

if (singularityBtn) {
    singularityBtn.addEventListener('click', () => {
        audioManager.playClick();
        showPanel(singularityScreen);
        startSingularityCore();
    });
}

if (exitSingularity) {
    exitSingularity.addEventListener('click', () => {
        singularityActive = false;
        showPanel(startScreen);
    });
}

function startGame() {
    score = 0;
    difficultyFactor = 1;
    updateScore(0);
    showPanel(gameScreen);
    nextRound();
}

// --- Mind Warp Logic ---
function nextRound() {
    const wordIndex = Math.floor(Math.random() * COLORS.length);
    const colorIndex = Math.floor(Math.random() * COLORS.length);
    
    const displayWord = COLORS[wordIndex].name;
    const displayColor = COLORS[colorIndex].hex;
    const correctColorName = COLORS[colorIndex].name;

    targetWord.textContent = displayWord;
    targetWord.style.color = displayColor;
    
    targetWord.style.transform = 'scale(0.8)';
    setTimeout(() => { targetWord.style.transform = 'scale(1)'; }, 10);

    generateOptions(correctColorName);
    startTimer();
}

function generateOptions(correctName) {
    optionsGrid.innerHTML = '';
    let options = [correctName];
    while (options.length < 4) {
        const randomName = COLORS[Math.floor(Math.random() * COLORS.length)].name;
        if (!options.includes(randomName)) options.push(randomName);
    }
    options.sort(() => Math.random() - 0.5);
    
    options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.textContent = opt;
        btn.onclick = () => handleChoice(opt === correctName);
        optionsGrid.appendChild(btn);
    });
}

function handleChoice(isCorrect) {
    clearInterval(gameTimer);
    if (isCorrect) {
        audioManager.playCorrect();
        createSuccessEffect();
        score += 10;
        difficultyFactor += 0.05;
        updateScore(score);
        nextRound();
    } else {
        audioManager.playWrong();
        gameOver();
    }
}

function createSuccessEffect() {
    const flash = document.createElement('div');
    flash.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0, 255, 170, 0.1); pointer-events: none; z-index: 100; transition: opacity 0.3s;';
    document.body.appendChild(flash);
    setTimeout(() => {
        flash.style.opacity = '0';
        setTimeout(() => document.body.removeChild(flash), 300);
    }, 50);
}

function startTimer() {
    clearInterval(gameTimer);
    timeLeft = 100;
    
    const currentLevelEl = document.getElementById('current-level');
    let baseTime = 6;
    
    if (score >= 40) {
        baseTime = 3;
        if (currentLevelEl) {
            currentLevelEl.textContent = 'EXPERT';
            currentLevelEl.style.color = '#7000ff';
        }
    } else if (score >= 20) {
        baseTime = 4;
        if (currentLevelEl) {
            currentLevelEl.textContent = 'HARD';
            currentLevelEl.style.color = '#ff3366';
        }
    } else {
        if (currentLevelEl) {
            currentLevelEl.textContent = '1 (НУБ)';
            currentLevelEl.style.color = '#00f2ff';
        }
    }

    const speed = (baseTime * 1000) / (100 * difficultyFactor); 
    
    gameTimer = setInterval(() => {
        timeLeft -= 1;
        timerBar.style.width = timeLeft + '%';
        
        if (timeLeft < 30) {
            timerBar.style.backgroundColor = '#ff3366';
        } else {
            if (score >= 40) timerBar.style.backgroundColor = '#7000ff';
            else if (score >= 20) timerBar.style.backgroundColor = '#ff3366';
            else timerBar.style.backgroundColor = '#00f2ff';
        }

        if (timeLeft <= 0) {
            clearInterval(gameTimer);
            gameOver();
        }
    }, speed);
}

// --- Нейро-Дешифратор Logic ---
function startDecoder() {
    score = 0;
    decoderActive = true;
    decoderScoreEl.textContent = '0';
    showPanel(decoderScreen);
    nextDecoderRound(2);
}

async function nextDecoderRound(length) {
    decoderStatus.textContent = 'ВЗЛОМ ПАМЯТИ...';
    decoderStatus.style.color = '#7000ff';
    inputZone.style.display = 'none';
    sequenceDisplay.innerHTML = '';
    
    decoderSequence = [];
    for (let i = 0; i < length; i++) {
        decoderSequence.push(DECODER_SYMBOLS[Math.floor(Math.random() * DECODER_SYMBOLS.length)]);
    }

    // Show sequence
    for (const sym of decoderSequence) {
        const el = document.createElement('div');
        el.className = 'sequence-item';
        el.textContent = sym;
        el.style.cssText = 'font-size: 3rem; color: #fff; padding: 10px; border: 1px solid #7000ff; border-radius: 10px; background: rgba(112, 0, 255, 0.2); animation: pulse 0.5s;';
        sequenceDisplay.appendChild(el);
        await new Promise(r => setTimeout(r, 600));
        el.style.opacity = '0.3';
        await new Promise(r => setTimeout(r, 200));
    }

    sequenceDisplay.innerHTML = '<p style="color: #7000ff; font-weight: bold; letter-spacing: 2px;">ТВОЙ ХОД, ХАКЕР!</p>';
    showDecoderOptions();
    startStabilityTimer();
}

function showDecoderOptions() {
    inputZone.style.display = 'block';
    decoderOptions.innerHTML = '';
    userSequence = [];
    
    DECODER_SYMBOLS.forEach(sym => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        btn.textContent = sym;
        btn.onclick = () => {
            audioManager.playClick();
            handleDecoderInput(sym);
        };
        decoderOptions.appendChild(btn);
    });
}

function handleDecoderInput(sym) {
    userSequence.push(sym);
    
    // Check if correct so far
    if (userSequence[userSequence.length - 1] !== decoderSequence[userSequence.length - 1]) {
        audioManager.playWrong();
        gameOver();
        return;
    }

    audioManager.playCorrect();

    if (userSequence.length === decoderSequence.length) {
        clearInterval(gameTimer);
        score += 1;
        decoderScoreEl.textContent = Math.min(score * 5, 100);
        nextDecoderRound(2 + Math.floor(score / 3));
    }
}

function startStabilityTimer() {
    clearInterval(gameTimer);
    timeLeft = 100;
    decoderStatus.textContent = 'КАНАЛ ОТКРЫТ';
    decoderStatus.style.color = '#00ffaa';
    
    const baseTime = score > 10 ? 3 : 5;
    const speed = (baseTime * 1000) / 100;

    gameTimer = setInterval(() => {
        timeLeft -= 1;
        stabilityBar.style.width = timeLeft + '%';
        if (timeLeft <= 0) {
            clearInterval(gameTimer);
            gameOver();
        }
    }, speed);
}

// --- Neuro-Matrix Logic ---
function startMatrix() {
    score = 0;
    matrixLevel = 1;
    matrixGridSize = 3;
    matrixTilesToRemember = 3;
    matrixScoreEl.textContent = '0';
    matrixLevelEl.textContent = '1';
    showPanel(matrixScreen);
    nextMatrixRound();
}

async function nextMatrixRound() {
    matrixInputActive = false;
    matrixHint.textContent = 'СМОТРИ В ОБА!';
    matrixHint.style.color = '#ffd700';
    
    // Adjust difficulty
    if (matrixLevel > 5) matrixGridSize = 4;
    if (matrixLevel > 10) matrixGridSize = 5;
    matrixTilesToRemember = 2 + Math.floor(matrixLevel / 2);
    
    generateMatrixGrid();
    
    // Choose random tiles
    matrixSequence = [];
    const totalTiles = matrixGridSize * matrixGridSize;
    while (matrixSequence.length < matrixTilesToRemember) {
        const rand = Math.floor(Math.random() * totalTiles);
        if (!matrixSequence.includes(rand)) matrixSequence.push(rand);
    }
    
    // Flash tiles
    await new Promise(r => setTimeout(r, 800));
    for (const tileId of matrixSequence) {
        const tile = document.querySelector(`[data-id="${tileId}"]`);
        tile.classList.add('active');
        audioManager.playClick();
        await new Promise(r => setTimeout(r, 600));
        tile.classList.remove('active');
        await new Promise(r => setTimeout(r, 200));
    }
    
    matrixInputActive = true;
    matrixUserSequence = [];
    matrixHint.textContent = 'ПОВТОРЯЙ ИЛИ УМРИ';
    matrixHint.style.color = '#00f2ff';
    startMatrixTimer();
}

function generateMatrixGrid() {
    matrixGrid.innerHTML = '';
    matrixGrid.style.gridTemplateColumns = `repeat(${matrixGridSize}, 1fr)`;
    const totalTiles = matrixGridSize * matrixGridSize;
    
    for (let i = 0; i < totalTiles; i++) {
        const tile = document.createElement('div');
        tile.className = 'matrix-tile';
        tile.dataset.id = i;
        tile.onclick = () => handleMatrixClick(i);
        matrixGrid.appendChild(tile);
    }
}

function handleMatrixClick(id) {
    if (!matrixInputActive) return;
    
    const tile = document.querySelector(`[data-id="${id}"]`);
    if (tile.classList.contains('correct') || tile.classList.contains('wrong')) return;
    
    matrixUserSequence.push(id);
    
    const expected = matrixSequence[matrixUserSequence.length - 1];
    
    if (id === expected) {
        tile.classList.add('correct');
        audioManager.playCorrect();
        
        if (matrixUserSequence.length === matrixSequence.length) {
            matrixInputActive = false;
            clearInterval(gameTimer);
            score += matrixLevel * 10;
            matrixScoreEl.textContent = score;
            matrixLevel++;
            matrixLevelEl.textContent = matrixLevel;
            setTimeout(nextMatrixRound, 1000);
        }
    } else {
        tile.classList.add('wrong');
        audioManager.playWrong();
        gameOver();
    }
}

function startMatrixTimer() {
    clearInterval(gameTimer);
    timeLeft = 100;
    const speed = (5000) / 100; // 5 seconds to repeat

    gameTimer = setInterval(() => {
        timeLeft -= 1;
        matrixTimerBar.style.width = timeLeft + '%';
        if (timeLeft <= 0) {
            clearInterval(gameTimer);
            gameOver();
        }
    }, speed);
}

// --- Singularity Core Logic ---
let singularityActive = false;
function startSingularityCore() {
    if (!sCanvas || !sCtx) return;
    singularityActive = true;
    
    function resizeCanvas() {
        if (!sCanvas) return;
        sCanvas.width = sCanvas.offsetWidth;
        sCanvas.height = sCanvas.offsetHeight;
    }
    
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    
    let particles = [];
    for(let i=0; i<100; i++) {
        particles.push({
            x: sCanvas.width/2,
            y: sCanvas.height/2,
            r: Math.random() * 2 + 1,
            angle: Math.random() * Math.PI * 2,
            v: Math.random() * 2 + 1,
            dist: Math.random() * 100 + 50
        });
    }

    function animateS() {
        if(!singularityActive) return;
        sCtx.fillStyle = 'rgba(5, 5, 5, 0.2)';
        sCtx.fillRect(0, 0, sCanvas.width, sCanvas.height);
        
        particles.forEach(p => {
            p.angle += 0.02;
            let targetX = sCanvas.width/2 + Math.cos(p.angle) * p.dist;
            let targetY = sCanvas.height/2 + Math.sin(p.angle) * p.dist;
            
            sCtx.fillStyle = '#ffd700';
            sCtx.beginPath();
            sCtx.arc(targetX, targetY, p.r, 0, Math.PI * 2);
            sCtx.fill();
        });
        
        if (evolutionVal) evolutionVal.textContent = Math.floor(Math.random() * 1000 + 9000);
        requestAnimationFrame(animateS);
    }
    animateS();
}

function updateScore(val) {
    currentScoreEl.textContent = val;
}

function gameOver() {
    clearInterval(gameTimer);
    decoderActive = false;
    singularityActive = false;
    
    gameScreen.classList.add('shake');
    decoderScreen.classList.add('shake');
    setTimeout(() => { 
        gameScreen.classList.remove('shake'); 
        decoderScreen.classList.remove('shake');
    }, 300);

    const finalScore = currentGame === 'mindwarp' ? score : (currentGame === 'decoder' ? score * 10 : score);

    if (finalScore >= 60 && unlockArea && unlockArea.style.display !== 'block') {
        audioManager.playUnlock();
        unlockArea.style.display = 'block';
    } else if (unlockArea && finalScore < 60) {
        unlockArea.style.display = 'none';
    }

    if (finalScore > highScore) {
        highScore = finalScore;
        localStorage.setItem('mindWarpHighScore', highScore);
        bestScoreEl.textContent = highScore;
    }
    
    finalScoreEl.textContent = finalScore;
    recordScoreEl.textContent = highScore;
    
    setTimeout(() => {
        showPanel(gameOverScreen);
    }, 500);
}

// Initialize Background Particles
function createParticles() {
    const container = document.querySelector('.stars-container');
    if (!container) return;
    
    const canvas = document.createElement('canvas');
    canvas.className = 'particles-canvas';
    canvas.style.cssText = 'position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; opacity: 0.6;';
    container.appendChild(canvas);
    
    const ctx = canvas.getContext('2d');
    let particles = [];
    let mouse = { x: -1000, y: -1000 };
    
    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        
        // Tilt grid
        const rotateX = 60 + (e.clientY / window.innerHeight - 0.5) * 10;
        const rotateY = (e.clientX / window.innerWidth - 0.5) * 10;
        container.style.setProperty('--rotate-x', `${rotateX}deg`);
        container.style.setProperty('--rotate-y', `${rotateY}deg`);
    });
    
    resize();
    
    for (let i = 0; i < 70; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 0.8,
            vy: (Math.random() - 0.5) * 0.8,
            radius: Math.random() * 1.5 + 0.5,
            originalVx: 0,
            originalVy: 0
        });
    }
    
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Cursor Glow
        const gradient = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 150);
        gradient.addColorStop(0, 'rgba(0, 242, 255, 0.15)');
        gradient.addColorStop(1, 'rgba(0, 242, 255, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = 'rgba(0, 242, 255, 0.7)';
        ctx.strokeStyle = 'rgba(0, 242, 255, 0.08)';
        
        particles.forEach((p, i) => {
            // Mouse Interaction
            const dxMouse = p.x - mouse.x;
            const dyMouse = p.y - mouse.y;
            const distMouse = Math.sqrt(dxMouse * dxMouse + dyMouse * dyMouse);
            
            if (distMouse < 120) {
                const force = (120 - distMouse) / 120;
                p.x += (dxMouse / distMouse) * force * 5;
                p.y += (dyMouse / distMouse) * force * 5;
            }

            p.x += p.vx;
            p.y += p.vy;
            
            if (p.x < 0) p.x = canvas.width;
            if (p.x > canvas.width) p.x = 0;
            if (p.y < 0) p.y = canvas.height;
            if (p.y > canvas.height) p.y = 0;
            
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
            
            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j];
                const dx = p.x - p2.x;
                const dy = p.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                if (dist < 130) {
                    ctx.lineWidth = (1 - dist / 130) * 0.8;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                }
            }
        });
        requestAnimationFrame(animate);
    }
    animate();
}

createParticles();

function showPanel(panelToShow) {
    [startScreen, gameScreen, gameOverScreen, decoderScreen, singularityScreen, matrixScreen].forEach(p => {
        if (p) p.classList.remove('active');
    });
    if (panelToShow) panelToShow.classList.add('active');
}

