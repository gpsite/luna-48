// 2048 clone that uses images for tiles.
// Edit imageMap to point values (2,4,8,...) to URLs (local or remote).
// If a value is missing in imageMap, the tile will fall back to showing the number.

const imageMap = {
     2: 'images/2.jpeg',
     4: 'images/4.jpeg',
     8: 'images/8.jpeg',
     16: 'images/16.jpeg',
     32: 'images/32.jpeg',
     64: 'images/64.jpeg',
     128: 'images/128.jpeg',
     256: 'images/256.jpeg',
     512: 'images/512.jpeg',
     1024: 'images/1024.jpeg',
     2048: 'images/2048.jpeg',
};


// game state
const SIZE = 4;
let board = [];
let score = 0;

const gridEl = document.getElementById('grid');
const scoreEl = document.getElementById('score');
const restartBtn = document.getElementById('restart');
const messageEl = document.getElementById('message');

function init() {
  board = Array.from({length:SIZE}, ()=>Array(SIZE).fill(0));
  score = 0;
  updateScore();
  renderGridBase();
  spawnRandom();
  spawnRandom();
  render();
  hideMessage();
}

// Create 4x4 cell elements. Tiles will be appended inside cells to guarantee alignment.
function renderGridBase(){
  gridEl.innerHTML = '';
  for(let r=0;r<SIZE;r++){
    for(let c=0;c<SIZE;c++){
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      gridEl.appendChild(cell);
    }
  }
}

// spawn a 2 or 4 in a random empty cell
function spawnRandom(){
  const empties = [];
  for(let r=0;r<SIZE;r++){
    for(let c=0;c<SIZE;c++){
      if(board[r][c] === 0) empties.push([r,c]);
    }
  }
  if(!empties.length) return false;
  const [r,c] = empties[Math.floor(Math.random()*empties.length)];
  board[r][c] = Math.random() < 0.9 ? 2 : 4;
  return true;
}

// render entire board: remove previous tiles then append tile inside each cell
function render(){
  // clear old tiles inside cells
  document.querySelectorAll('.cell').forEach(cell => {
    cell.querySelectorAll('.tile').forEach(t => t.remove());
  });

  for(let r=0;r<SIZE;r++){
    for(let c=0;c<SIZE;c++){
      const val = board[r][c];
      if(val){
        const tile = document.createElement('div');
        tile.className = 'tile new';
        const imgUrl = imageMap[val];
        if(imgUrl){
          tile.style.backgroundImage = `url("${imgUrl}")`;
          tile.style.backgroundSize = 'cover';
          tile.style.backgroundRepeat = 'no-repeat';
          tile.style.backgroundPosition = 'center';
        } else {
          tile.style.background = '#eee';
          tile.textContent = val;
        }
        const cellIndex = r * SIZE + c;
        const cellEl = gridEl.children[cellIndex];
        if(cellEl) cellEl.appendChild(tile);
      }
    }
  }
  updateScore();
}

// movement helpers
function cloneBoard(b){
  return b.map(row=>row.slice());
}

function transpose(b){
  const res = Array.from({length:SIZE}, ()=>Array(SIZE).fill(0));
  for(let r=0;r<SIZE;r++) for(let c=0;c<SIZE;c++) res[c][r]=b[r][c];
  return res;
}

function reverseRows(b){
  return b.map(row => row.slice().reverse());
}

// compress & merge one row to the left
function processRowLeft(row){
  const newRow = row.filter(v=>v!==0);
  let gained = 0;
  for(let i=0;i<newRow.length-1;i++){
    if(newRow[i] !== 0 && newRow[i] === newRow[i+1]){
      newRow[i] = newRow[i]*2;
      gained += newRow[i];
      newRow[i+1] = 0;
    }
  }
  const merged = newRow.filter(v=>v!==0);
  while(merged.length < SIZE) merged.push(0);
  return {row: merged, gained};
}

function moveLeft(){
  const old = cloneBoard(board);
  let moved = false;
  let gained = 0;
  for(let r=0;r<SIZE;r++){
    const result = processRowLeft(board[r]);
    board[r] = result.row;
    gained += result.gained;
    if(result.row.join(',') !== old[r].join(',')) moved = true;
  }
  if(moved){
    score += gained;
    spawnRandom();
    render();
    checkGameEnd();
  }
}

function moveRight(){
  board = reverseRows(board);
  moveLeft();
  board = reverseRows(board);
  render();
}

function moveUp(){
  board = transpose(board);
  moveLeft();
  board = transpose(board);
  render();
}

function moveDown(){
  board = transpose(board);
  board = reverseRows(board);
  moveLeft();
  board = reverseRows(board);
  board = transpose(board);
  render();
}

function updateScore(){
  scoreEl.textContent = score;
}

function anyMovesAvailable(){
  for(let r=0;r<SIZE;r++){
    for(let c=0;c<SIZE;c++){
      if(board[r][c] === 0) return true;
      const v = board[r][c];
      if(c+1<SIZE && board[r][c+1] === v) return true;
      if(r+1<SIZE && board[r+1][c] === v) return true;
    }
  }
  return false;
}

function checkGameEnd(){
  for(let r=0;r<SIZE;r++) for(let c=0;c<SIZE;c++) if(board[r][c] === 2048){
    showMessage('You win!', 'win');
    return;
  }
  if(!anyMovesAvailable()){
    showMessage('No moves — Game Over', 'lose');
  }
}

function showMessage(text, type){
  messageEl.textContent = text;
  messageEl.className = `message ${type}`;
  messageEl.classList.remove('hidden');
}

function hideMessage(){
  messageEl.className = 'message hidden';
}

// keyboard input still supported
document.addEventListener('keydown', (e)=>{
  if(e.key === 'ArrowLeft') { e.preventDefault(); moveLeft(); }
  else if(e.key === 'ArrowRight') { e.preventDefault(); moveRight(); }
  else if(e.key === 'ArrowUp') { e.preventDefault(); moveUp(); }
  else if(e.key === 'ArrowDown') { e.preventDefault(); moveDown(); }
});

// restart
restartBtn.addEventListener('click', ()=>init());

// --------- Touch / Swipe handling (mobile) ---------
// This implementation:
//  - listens on the grid element
//  - prevents page scrolling while swiping inside the grid
//  - detects primary swipe direction and triggers corresponding move()

let touchStart = null;
let touchActive = false;
const threshold = 30; // px

function onTouchStart(e){
  if(e.touches && e.touches.length > 1) return; // ignore multi-touch
  const t = (e.touches && e.touches[0]) || e;
  touchStart = {x: t.clientX, y: t.clientY, time: Date.now()};
  touchActive = true;
}

function onTouchMove(e){
  if(!touchActive || !touchStart) return;
  // If the movement is significant, prevent the default browser scroll to keep swipe within the game
  const t = (e.touches && e.touches[0]) || e;
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  const absX = Math.abs(dx), absY = Math.abs(dy);

  // If movement exceeds a small threshold, prevent page scroll
  if(Math.max(absX, absY) > 8 && e.cancelable){
    e.preventDefault();
  }
}

function onTouchEnd(e){
  if(!touchStart) { touchActive = false; return; }
  const t = (e.changedTouches && e.changedTouches[0]) || e;
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  const absX = Math.abs(dx), absY = Math.abs(dy);

  if(Math.max(absX, absY) > threshold){
    if(absX > absY){
      if(dx > 0) moveRight(); else moveLeft();
    } else {
      if(dy > 0) moveDown(); else moveUp();
    }
  }

  touchStart = null;
  touchActive = false;
}

// Add listeners: touchmove must be passive:false so we can call preventDefault
gridEl.addEventListener('touchstart', onTouchStart, {passive: true});
gridEl.addEventListener('touchmove', onTouchMove, {passive: false});
gridEl.addEventListener('touchend', onTouchEnd, {passive: true});
gridEl.addEventListener('touchcancel', () => { touchStart = null; touchActive = false; }, {passive: true});

// Optional: pointer support for dragging with mouse or touch stylus
let pointerDown = false;
let pointerStart = null;
gridEl.addEventListener('pointerdown', (e) => {
  // Only react to primary button / finger
  if (e.isPrimary) {
    pointerDown = true;
    pointerStart = {x: e.clientX, y: e.clientY};
  }
});
gridEl.addEventListener('pointerup', (e) => {
  if(!pointerDown || !pointerStart) { pointerDown = false; pointerStart = null; return; }
  const dx = e.clientX - pointerStart.x;
  const dy = e.clientY - pointerStart.y;
  const absX = Math.abs(dx), absY = Math.abs(dy);
  if(Math.max(absX, absY) > threshold){
    if(absX > absY){
      if(dx > 0) moveRight(); else moveLeft();
    } else {
      if(dy > 0) moveDown(); else moveUp();
    }
  }
  pointerDown = false;
  pointerStart = null;
});

// initialize
init();