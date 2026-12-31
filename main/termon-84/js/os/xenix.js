// termon-84/js/os/xenix.js
import { calcDiskUsage, resolvePath } from '../fs.js';
import { handleDosCommand } from './dos.js';
import { SnakeGame } from '../apps/snake.js';

export async function handleXenixCommand(trimmed, state, ctx) {
  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  if (cmd === 'help') {
    ctx.printLine(
      'XENIX-84: ls [-a] | pwd | cd | cat | edit | vi | mkdir | rmdir | rm | cp | mv | grep | xxd | df | ps | uname | whoami | date | time | wait | tape | cal | basic | gui | snake | dial | decode | reboot | clear'
    );
    return;
  }

  if (cmd === 'clear') {
    ctx.dom.outputLog.innerHTML = '';
    return;
  }

  if (cmd === 'reboot') {
    ctx.showBootMenu();
    return;
  }

  if (cmd === 'pwd') {
    ctx.printLine('/' + state.currentPath.join('/').toLowerCase());
    return;
  }

  if (cmd === 'whoami') {
    ctx.printLine('root');
    return;
  }

  if (cmd === 'uname') {
    ctx.printLine('XENIX termon84 1.0 8088 i86 MicroSistemas-84');
    return;
  }

  if (cmd === 'ps') {
    ctx.printLine('  PID TTY    TIME CMD\n    1 tty0   0:01 /etc/init\n   14 tty0   0:00 -sh\n   22 tty0   0:00 /dev/com1');
    return;
  }

  if (cmd === 'df') {
    const u = calcDiskUsage(state.drives.A);
    ctx.printLine(`/dev/fd0 360K total, ${Math.ceil(u.bytes / 1024)}K used`);
    return;
  }

  if (cmd === 'ls') {
    const showAll = args.includes('-a') || args.includes('-la');
    const dir = state.drives[state.currentDrive];
    let cur = dir;
    for (const p of state.currentPath) {
      cur = cur?.children?.[p];
    }
    if (!cur?.children) return;

    for (const [name, info] of Object.entries(cur.children)) {
      if (info.hidden && !showAll) continue;
      const perm = info.type === 'dir' ? 'drwxr-xr-x' : (info.readonly ? '-r--r--r--' : '-rw-r--r--');
      const size = info.type === 'dir' ? 512 : (info.content?.length || 0);
      ctx.printLine(`${perm} 1 root sys ${String(size).padStart(5, ' ')} Oct 14 ${name.toLowerCase()}${info.type === 'dir' ? '/' : ''}`);
    }
    return;
  }

  if (cmd === 'cd') {
    if (!args.length || args[0] === '~' || args[0] === '/') {
      state.currentPath = [];
      return;
    }
    const res = resolvePath(args[0], state, ctx);
    if (res.node && res.node.type === 'dir') {
      state.currentPath = res.fullPath;
    } else {
      ctx.printLine(`sh: cd: ${args[0]}: not found`);
    }
    return;
  }

  if (cmd === 'gui') {
    ctx.gui.start();
    return;
  }

  if (cmd === 'basic') {
    state.mode = 'BASIC';
    ctx.printLine('TERMON-BASIC v1.1 (SYSTEM para sair)');
    return;
  }

  if (cmd === 'snake') {
    SnakeGame.start(state, ctx);
    return;
  }

  if (cmd === 'cat') { await handleDosCommand(`TYPE ${args[0] || ''}`, state, ctx, true); return; }
  if (cmd === 'edit' || cmd === 'vi') { await handleDosCommand(`EDIT ${args[0] || ''}`, state, ctx, true); return; }
  if (cmd === 'mkdir') { await handleDosCommand(`MD ${args[0] || ''}`, state, ctx, true); return; }
  if (cmd === 'rmdir') { await handleDosCommand(`RD ${args[0] || ''}`, state, ctx, true); return; }
  if (cmd === 'rm') { await handleDosCommand(`DEL ${args[0] || ''}`, state, ctx, true); return; }
  if (cmd === 'cp') { await handleDosCommand(`COPY ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'mv') { await handleDosCommand(`MOVE ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'grep') { await handleDosCommand(`FIND ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'xxd') { await handleDosCommand(`HEXVIEW ${args[0] || ''}`, state, ctx, true); return; }
  if (cmd === 'date') { await handleDosCommand(`DATE ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'time') { await handleDosCommand(`TIME ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'wait') { await handleDosCommand(`WAIT ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'tape') { await handleDosCommand(`TAPE ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'cal') { await handleDosCommand(`CAL ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'dial') { await handleDosCommand(`DIAL ${args.join(' ')}`, state, ctx, true); return; }
  if (cmd === 'decode') { await handleDosCommand(`DECODE ${args.join(' ')}`, state, ctx, true); return; }

  ctx.printLine(`sh: ${cmd}: not found`);
}
