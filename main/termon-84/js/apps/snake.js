// termon-84/js/apps/snake.js
import { RetroAudio } from '../audio.js';

export const SnakeGame = {
  timer: null,
  w: 36,
  h: 16,
  snake: [],
  dir: { x: 1, y: 0 },
  nextDir: { x: 1, y: 0 },
  food: { x: 10, y: 8 },
  score: 0,
  highScore: 0,
  alive: false,

  start(state, ctx) {
    state.mode = 'SNAKE';
    ctx.dom.inputLine.style.display = 'none';
    ctx.dom.snakeOverlay.classList.add('active');
    this.reset(state, ctx);
  },

  reset(state, ctx) {
    this.snake = [
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 }
    ];
    this.dir = { x: 1, y: 0 };
    this.nextDir = { x: 1, y: 0 };
    this.score = 0;
    this.alive = true;
    this.spawnFood();
    this.updateHud(ctx);
    this.render(ctx, false);

    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(state, ctx), 115);
  },

  spawnFood() {
    while (true) {
      const fx = Math.floor(Math.random() * (this.w - 2)) + 1;
      const fy = Math.floor(Math.random() * (this.h - 2)) + 1;
      if (!this.snake.some(s => s.x === fx && s.y === fy)) {
        this.food = { x: fx, y: fy };
        break;
      }
    }
  },

  tick(state, ctx) {
    if (!this.alive || state.mode !== 'SNAKE' || !state.isOn) return;
    this.dir = this.nextDir;

    const head = {
      x: this.snake[0].x + this.dir.x,
      y: this.snake[0].y + this.dir.y
    };

    const hitWall = head.x <= 0 || head.x >= this.w - 1 || head.y <= 0 || head.y >= this.h - 1;
    const hitSelf = this.snake.some(s => s.x === head.x && s.y === head.y);

    if (hitWall || hitSelf) {
      this.alive = false;
      RetroAudio.playBeep(180, 0.3, 0.09);
      this.render(ctx, true);
      return;
    }

    this.snake.unshift(head);

    if (head.x === this.food.x && head.y === this.food.y) {
      this.score += 10;
      if (this.score > this.highScore) this.highScore = this.score;
      RetroAudio.playBeep(980, 0.05, 0.07);
      this.spawnFood();
      this.updateHud(ctx);
    } else {
      this.snake.pop();
    }

    this.render(ctx, false);
  },

  updateHud(ctx) {
    if (ctx.dom.snakeScore) {
      ctx.dom.snakeScore.textContent =
        `PONTOS: ${String(this.score).padStart(3, '0')}  |  RECORDE: ${String(this.highScore).padStart(3, '0')}`;
    }
  },

  render(ctx, gameOver = false) {
    const rows = [];
    for (let y = 0; y < this.h; y++) {
      let row = '';
      for (let x = 0; x < this.w; x++) {
        if (y === 0 || y === this.h - 1) row += '═';
        else if (x === 0 || x === this.w - 1) row += '║';
        else if (this.snake[0].x === x && this.snake[0].y === y) row += '@';
        else if (this.snake.some(s => s.x === x && s.y === y)) row += '■';
        else if (this.food.x === x && this.food.y === y) row += '♦';
        else row += ' ';
      }
      rows.push(row);
    }
    if (gameOver) {
      rows[Math.floor(this.h / 2)] = '║     GAME OVER - PRESSIONE R      ║';
    }
    ctx.dom.snakePre.textContent = rows.join('\n');
  },

  stop(state, ctx) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    ctx.dom.snakeOverlay.classList.remove('active');

    if (state.mode === 'SNAKE') {
      state.mode = 'SHELL';
      ctx.dom.inputLine.style.display = 'flex';
      ctx.printLine(`[SNAKE.EXE] Pontuacao final: ${this.score}`);
      ctx.updatePrompt();
      ctx.dom.termInput.focus();
    }
  }
};
