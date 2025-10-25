// --- GAME STATE VARIABLES ---
const CANVAS = document.getElementById('game-canvas');
const CTX = CANVAS.getContext('2d');
const SCORE_DISPLAY = document.getElementById('score');

// --- SCREEN ELEMENTS (Make sure these IDs are in your index.html) ---
const homeScreen = document.getElementById('home-screen');
const gameScreen = document.getElementById('game-screen');
const startButton = document.getElementById('start-button');
const backButton = document.getElementById('back-button'); 
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreDisplay = document.getElementById('final-score');
const restartButton = document.getElementById('restart-button');
const homeFromGameOverButton = document.getElementById('home-from-gameover-button');

// --- SPEED CONSTANTS (Custom Speed Logic) ---
const BASE_SPEED = 250; 
const MIN_SPEED = 50;   
const SPEED_DECREMENT_STEP = 10; 
// ---------------------------

// --- GRID SIZE (30 pixels) ---
const GRID_SIZE = 30; 
// --- LOGICAL CANVAS SIZE (from index.html attributes) ---
const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 400;
// ------------------------------------------

let snake = [];
let food = {};
let score = 0;
let dx = GRID_SIZE; 
let dy = 0;        
let gameLoopInterval = null;
let currentSpeed = BASE_SPEED; 
let changingDirection = false; 
let isPaused = false; // Flag to track pause state

// --- MOBILE TOUCH VARIABLES ---
let startX = 0;
let startY = 0;
const SWIPE_THRESHOLD = 15; 

// --- ASSET VARIABLES & LOADING ---
const NUM_MASK_IMAGES = 9;
const maskImages = [];
const foodImage = new Image(); 

const backgroundSound = new Audio('assets/audio/background_sound.mp3'); 
const eatSound = new Audio('assets/audio/eat_sound.mp3');
const gameOverSound = new Audio('assets/audio/gameover_sound.mp3');

backgroundSound.loop = true;
backgroundSound.volume = 0.5;

function loadMaskImages() {
    // Load Supermask images
    for (let i = 1; i <= NUM_MASK_IMAGES; i++) {
        const img = new Image();
        img.src = `assets/images/mask_${i}.png?v=13`; // New cache buster
        maskImages.push(img);
    }
    
    // Load Food image
    foodImage.src = 'assets/images/food.png?v=13'; // New cache buster
}
loadMaskImages();
// ------------------------------------


// --- PAUSE/RESUME HANDLER FOR BROWSER MINIMIZATION ---

function handleVisibilityChange() {
    // Check if the game screen is currently visible
    const isGameActive = !gameScreen.classList.contains('hidden');

    if (!isGameActive) {
        // Only run logic if the game is actually started and on the game screen
        return;
    }
    
    // document.hidden is true when the page is minimized or the tab is switched
    if (document.hidden) {
        if (gameLoopInterval !== null) {
            pauseGame();
            console.log('Game paused (Browser minimized/tab switched).');
        }
    } else {
        if (isPaused && gameLoopInterval === null) {
            resumeGame();
            console.log('Game resumed (Browser refocused/tab active).');
        }
    }
}

function pauseGame() {
    clearInterval(gameLoopInterval);
    gameLoopInterval = null;
    isPaused = true;
    backgroundSound.pause();
    
    // Draw PAUSED message using the fixed 600x400 internal resolution
    CTX.fillStyle = 'rgba(0, 0, 0, 0.7)';
    CTX.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    CTX.fillStyle = 'white';
    CTX.font = '48px Arial';
    CTX.textAlign = 'center';
    CTX.fillText('PAUSED', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
}

function resumeGame() {
    if (isPaused) {
        // Redraw game before restarting loop to clear 'PAUSED' message
        drawGame(); 
        
        isPaused = false;
        gameLoopInterval = setInterval(gameLoop, currentSpeed);
        backgroundSound.play().catch(e => console.warn("Background audio resumed blocked."));
    }
}
// --------------------------------------------------------


// --- TOUCH/SWIPE HANDLERS FOR MOBILE SUPPORT ---

function handleTouchStart(event) {
    const touch = event.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
}

function handleTouchMove(event) {
    if (event.target === CANVAS) {
        event.preventDefault();
    }
}

function handleTouchEnd(event) {
    const touch = event.changedTouches[0];
    const endX = touch.clientX;
    const endY = touch.clientY;

    const deltaX = endX - startX;
    const deltaY = endY - startY;

    if (Math.abs(deltaX) > SWIPE_THRESHOLD || Math.abs(deltaY) > SWIPE_THRESHOLD) {
        let direction = null;

        if (Math.abs(deltaX) > Math.abs(deltaY)) {
            direction = (deltaX > 0) ? 39 : 37; 
        } else {
            direction = (deltaY > 0) ? 40 : 38; 
        }

        changeDirection({ keyCode: direction });
    }
}
// ----------------------------------------------


// --- GAME FUNCTIONS ---

function initializeGame() {
    // Ensure logical dimensions are set (though index.html does this)
    CANVAS.width = CANVAS_WIDTH;
    CANVAS.height = CANVAS_HEIGHT;
    
    snake = [
        { x: Math.floor(CANVAS.width / GRID_SIZE / 2) * GRID_SIZE, y: Math.floor(CANVAS.height / GRID_SIZE / 2) * GRID_SIZE },
        { x: Math.floor(CANVAS.width / GRID_SIZE / 2) * GRID_SIZE - GRID_SIZE, y: Math.floor(CANVAS.height / GRID_SIZE / 2) * GRID_SIZE },
        { x: Math.floor(CANVAS.width / GRID_SIZE / 2) * GRID_SIZE - 2 * GRID_SIZE, y: Math.floor(CANVAS.height / GRID_SIZE / 2) * GRID_SIZE }
    ];
    score = 0;
    SCORE_DISPLAY.textContent = `Score: ${score}`;
    dx = GRID_SIZE;
    dy = 0;
    changingDirection = false;
    isPaused = false; 
    
    placeFood();
}

function drawGame() {
    // DRAW CYAN/TEAL CHECKERBOARD BACKGROUND
    const COLOR_LIGHT = '#66FFE3'; 
    const COLOR_DARK = '#00CED1'; 
    
    for (let x = 0; x < CANVAS.width / GRID_SIZE; x++) {
        for (let y = 0; y < CANVAS.height / GRID_SIZE; y++) {
            CTX.fillStyle = (x + y) % 2 === 0 ? COLOR_LIGHT : COLOR_DARK;
            CTX.fillRect(x * GRID_SIZE, y * GRID_SIZE, GRID_SIZE, GRID_SIZE);
        }
    }

    // DRAW THE FOOD IMAGE
    if (foodImage.complete) {
        CTX.drawImage(foodImage, food.x, food.y, GRID_SIZE, GRID_SIZE);
    } else {
        CTX.fillStyle = 'red';
        CTX.fillRect(food.x, food.y, GRID_SIZE, GRID_SIZE);
    }

    // Draw the snake using custom mask images (30x30)
    snake.forEach((segment, index) => {
        const maskIndex = index % NUM_MASK_IMAGES; 
        const imageToDraw = maskImages[maskIndex];

        if (imageToDraw.complete) {
            CTX.drawImage(imageToDraw, segment.x, segment.y, GRID_SIZE, GRID_SIZE);
        } else {
            CTX.fillStyle = 'lime'; 
            CTX.fillRect(segment.x, segment.y, GRID_SIZE, GRID_SIZE);
        }
    });
}

function placeFood() {
    const max_x = CANVAS.width / GRID_SIZE - 1; 
    const max_y = CANVAS.height / GRID_SIZE - 1;
    
    food.x = Math.floor(Math.random() * max_x) * GRID_SIZE;
    food.y = Math.floor(Math.random() * max_y) * GRID_SIZE;
    
    snake.forEach(segment => {
        if (segment.x === food.x && segment.y === food.y) {
            placeFood();
        }
    });
}

function moveSnake() {
    const newHead = { x: snake[0].x + dx, y: snake[0].y + dy };
    snake.unshift(newHead);

    const didEatFood = snake[0].x === food.x && snake[0].y === food.y;

    if (didEatFood) {
        eatSound.play().catch(e => console.warn("Eat sound blocked."));
        score += 10;
        SCORE_DISPLAY.textContent = `Score: ${score}`;
        
        updateSpeed(); 
        
        placeFood(); 
    } else {
        snake.pop(); 
    }
}

function didGameEnd() {
    for (let i = 4; i < snake.length; i++) {
        if (snake[i].x === snake[0].x && snake[i].y === snake[0].y) return true;
    }
    const hitLeftWall = snake[0].x < 0;
    const hitRightWall = snake[0].x >= CANVAS.width;
    const hitTopWall = snake[0].y < 0;
    const hitBottomWall = snake[0].y >= CANVAS_HEIGHT; // Use constant for clarity

    return hitLeftWall || hitRightWall || hitTopWall || hitBottomWall;
}

function gameLoop() {
    if (didGameEnd()) {
        gameOverSound.play().catch(e => console.warn("Game Over sound blocked."));
        stopGame(false); 
        finalScoreDisplay.textContent = `Final Score: ${score}`;
        gameOverScreen.classList.remove('hidden'); 
        document.getElementById('game-screen').classList.add('hidden');
        return;
    }
    
    changingDirection = false;
    moveSnake();
    drawGame(); 
}

function changeDirection(event) {
    const LEFT_KEY = 37;
    const RIGHT_KEY = 39;
    const UP_KEY = 38;
    const DOWN_KEY = 40;

    if (changingDirection) return;
    changingDirection = true;

    const keyPressed = event.keyCode;
    const goingUp = dy === -GRID_SIZE;
    const goingDown = dy === GRID_SIZE;
    const goingRight = dx === GRID_SIZE;
    const goingLeft = dx === -GRID_SIZE;

    if (keyPressed === LEFT_KEY && !goingRight) {
        dx = -GRID_SIZE;
        dy = 0;
    } else if (keyPressed === UP_KEY && !goingDown) {
        dx = 0;
        dy = -GRID_SIZE;
    } else if (keyPressed === RIGHT_KEY && !goingLeft) {
        dx = GRID_SIZE;
        dy = 0;
    } else if (keyPressed === DOWN_KEY && !goingUp) {
        dx = 0;
        dy = GRID_SIZE;
    }
}

function updateSpeed() {
    const scoreThresholdsPassed = Math.floor(score / 50); 
    let newSpeed = BASE_SPEED - (scoreThresholdsPassed * SPEED_DECREMENT_STEP);
    newSpeed = Math.max(newSpeed, MIN_SPEED);

    if (newSpeed < currentSpeed) {
        currentSpeed = newSpeed;
        
        if (gameLoopInterval !== null && !isPaused) { 
            clearInterval(gameLoopInterval);
            gameLoopInterval = setInterval(gameLoop, currentSpeed);
        }
    }
}

function startGame() {
    gameOverScreen.classList.add('hidden'); 
    initializeGame();
    currentSpeed = BASE_SPEED; 
    
    backgroundSound.play().catch(e => console.warn("Background audio blocked by browser.")); 
    
    // Setup controls (only once)
    document.addEventListener('keydown', changeDirection); 
    CANVAS.addEventListener('touchstart', handleTouchStart, false);
    CANVAS.addEventListener('touchmove', handleTouchMove, false);
    CANVAS.addEventListener('touchend', handleTouchEnd, false);
    
    // Setup browser visibility listener (only once)
    document.addEventListener('visibilitychange', handleVisibilityChange, false);
    
    // Start game loop
    gameLoopInterval = setInterval(gameLoop, currentSpeed); 
}

function stopGame(stopMusic = true) { 
    if (gameLoopInterval) {
        clearInterval(gameLoopInterval);
        gameLoopInterval = null;
    }
    isPaused = false; // Ensure pause state is reset
    
    // Remove controls and visibility listener when game is explicitly stopped (e.g., game over, back to home)
    document.removeEventListener('keydown', changeDirection); 
    CANVAS.removeEventListener('touchstart', handleTouchStart);
    CANVAS.removeEventListener('touchmove', handleTouchMove);
    CANVAS.removeEventListener('touchend', handleTouchEnd);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    
    if (stopMusic) {
        backgroundSound.pause();
        backgroundSound.currentTime = 0; 
    }
}


// --- SCREEN TRANSITION LOGIC ---

document.addEventListener('DOMContentLoaded', () => {
    startButton.addEventListener('click', () => {
        homeScreen.classList.add('hidden'); 
        gameScreen.classList.remove('hidden'); 
        backButton.classList.remove('hidden');
        startGame(); 
    });

    backButton.addEventListener('click', () => {
        gameScreen.classList.add('hidden'); 
        homeScreen.classList.remove('hidden'); 
        backButton.classList.add('hidden');
        stopGame(); 
    });

    restartButton.addEventListener('click', () => {
        gameOverScreen.classList.add('hidden');
        gameScreen.classList.remove('hidden');
        startGame(); 
    });

    homeFromGameOverButton.addEventListener('click', () => {
        gameOverScreen.classList.add('hidden');
        homeScreen.classList.remove('hidden');
        stopGame(); 
    });

    initializeGame();
    drawGame(); 
});