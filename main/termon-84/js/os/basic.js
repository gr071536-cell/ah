// termon-84/js/os/basic.js
import { RetroAudio } from '../audio.js';
import {
  FLOPPY_CAPACITY_BYTES,
  calcDiskUsage,
  getDosDate,
  getDirAtPath,
  resolvePath,
  saveAllStorage
} from '../fs.js';
import { ALL_NODES, modemConfig } from '../modem.js';

let consecutiveMisses = 0;

function hashDialNumber(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

async function interruptibleSleep(ms, state, ctx) {
  const step = 100;
  let elapsed = 0;
  while (elapsed < ms && state.isOn && !state.basicBreakRequested) {
    const chunk = Math.min(step, ms - elapsed);
    await ctx.sleep(chunk);
    elapsed += chunk;
  }
}

async function probeDialLine(rawNumber, state, ctx) {
  if (!modemConfig.power) return 'NO CARRIER';
  const clean = String(rawNumber || '').replace(/\D/g, '');
  if (!clean) return 'NO CARRIER';

  // Cooldown curto da central telefônica após > 10 falhas seguidas
  if (consecutiveMisses > 10) {
    ctx.printLine('LINE RESET / COOLDOWN...');
    await interruptibleSleep(3800, state, ctx);
    consecutiveMisses = 0;
    if (state.basicBreakRequested || !state.isOn) return 'NO CARRIER';
  }

  // Atraso realista curto (~1.6s a ~2.3s) mantendo interrupção via ESC / CTRL+C
  const delayMs = 1600 + Math.floor(Math.random() * 700);
  await interruptibleSleep(delayMs, state, ctx);
  if (state.basicBreakRequested || !state.isOn) return 'NO CARRIER';

  if (ALL_NODES[clean]) {
    consecutiveMisses = 0;
    return 'CONNECT';
  }

  consecutiveMisses++;
  const bucket = hashDialNumber(clean) % 3;
  return bucket === 0 ? 'BUSY' : 'NO CARRIER';
}

async function resolveDialCallsInExpr(rawExpr, vars, state, ctx) {
  let expr = String(rawExpr || '');
  let guard = 0;
  while (guard++ < 8) {
    const m = /\bDIAL\s*\(/i.exec(expr);
    if (!m) break;
    const openIdx = m.index + m[0].length - 1;
    let depth = 1;
    let inQuotes = false;
    let closeIdx = -1;
    for (let i = openIdx + 1; i < expr.length; i++) {
      const ch = expr[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes) {
        if (ch === '(') depth++;
        else if (ch === ')') {
          depth--;
          if (depth === 0) { closeIdx = i; break; }
        }
      }
    }
    if (closeIdx === -1) return { ok: false, expr: '' };
    const argExpr = expr.slice(openIdx + 1, closeIdx);
    const argRes = evalBasicExpr(argExpr, vars);
    if (!argRes.ok) return { ok: false, expr: '' };
    const status = await probeDialLine(argRes.value, state, ctx);
    if (state.basicBreakRequested || !state.isOn) return { ok: false, aborted: true, expr: '' };
    expr = expr.slice(0, m.index) + JSON.stringify(status) + expr.slice(closeIdx + 1);
  }
  return { ok: true, expr };
}

function evalBasicExpr(rawExpr, vars, asCondition = false) {
  const expr = String(rawExpr || '').trim();
  if (!expr) return { ok: false, value: 0 };

  const segments = [];
  let i = 0;
  while (i < expr.length) {
    if (expr[i] === '"') {
      let j = i + 1;
      while (j < expr.length && expr[j] !== '"') j++;
      if (j >= expr.length) return { ok: false, value: 0 }; // aspa não fechada
      segments.push({ type: 'str', val: expr.slice(i, j + 1) });
      i = j + 1;
    } else {
      let j = i;
      while (j < expr.length && expr[j] !== '"') j++;
      segments.push({ type: 'code', val: expr.slice(i, j) });
      i = j;
    }
  }

  let js = '';
  for (const seg of segments) {
    if (seg.type === 'str') {
      js += seg.val;
      continue;
    }
    let code = seg.val.toUpperCase();
    if (asCondition) {
      code = code
        .replace(/<>/g, '!=')
        .replace(/([^<>=!])=([^=])/g, '$1==$2')
        .replace(/\bAND\b/g, '&&')
        .replace(/\bOR\b/g, '||')
        .replace(/\bNOT\b/g, '!');
    }
    code = code.replace(/\b[A-Z][A-Z0-9]*\$?/g, (token) => {
      if (token === 'INT') return 'Math.floor';
      if (token === 'ABS') return 'Math.abs';
      if (token === 'SQR') return 'Math.sqrt';
      if (token === 'SIN') return 'Math.sin';
      if (token === 'COS') return 'Math.cos';
      if (token === 'RND') return 'Math.random()';
      if (token === 'LEN') return '(s=>String(s).length)';
      if (token === 'STR$') return 'String';
      if (token === 'TRUE') return 'true';
      if (token === 'FALSE') return 'false';
      if (Object.prototype.hasOwnProperty.call(vars, token)) {
        const v = vars[token];
        return typeof v === 'string' ? JSON.stringify(v) : String(v);
      }
      return token.endsWith('$') ? '""' : '0';
    });
    js += code;
  }

  try {
    const val = Function(`"use strict"; return (${js});`)();
    return { ok: true, value: val };
  } catch {
    return { ok: false, value: 0 };
  }
}

function splitPrintItems(body) {
  const items = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      cur += ch;
    } else if (!inQuotes && (ch === ';' || ch === ',')) {
      items.push({ expr: cur.trim(), sep: ch });
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (inQuotes) return null; // aspas não fechadas
  if (cur.trim()) items.push({ expr: cur.trim(), sep: '' });
  return items;
}

function findMatchingNextPc(lineNums, basicProgram, startPc, varName) {
  let depth = 0;
  for (let i = startPc + 1; i < lineNums.length; i++) {
    const u = String(basicProgram[lineNums[i]] || '').trim().toUpperCase();
    if (/^FOR\s+/.test(u)) {
      depth++;
    } else if (/^NEXT(\s+|$)/.test(u)) {
      if (depth === 0) {
        const m = u.match(/^NEXT(?:\s+([A-Z][A-Z0-9]*))?/);
        if (!m?.[1] || m[1] === varName) return i;
      } else {
        depth--;
      }
    }
  }
  return -1;
}

export async function runBasicProgram(state, ctx) {
  const lineNums = Object.keys(state.basicProgram).map(Number).sort((a, b) => a - b);
  if (!lineNums.length) {
    ctx.printLine('Nenhum programa na memoria.');
    return;
  }

  ctx.setBusy(true);
  state.basicRunning = true;
  state.basicBreakRequested = false;
  consecutiveMisses = 0;
  const vars = {};
  const forStack = [];
  const gosubStack = [];
  let pc = 0;
  let steps = 0;

  const evalWithDial = async (rawExpr, asCondition = false) => {
    if (/\bDIAL\s*\(/i.test(String(rawExpr || ''))) {
      const resolved = await resolveDialCallsInExpr(rawExpr, vars, state, ctx);
      if (!resolved.ok) return { ok: false, aborted: Boolean(resolved.aborted), value: 0 };
      return evalBasicExpr(resolved.expr, vars, asCondition);
    }
    return evalBasicExpr(rawExpr, vars, asCondition);
  };

  const execStatement = async (rawStmt, ln) => {
    const stmt = String(rawStmt || '').trim();
    if (!stmt) return { action: 'next' };
    const upper = stmt.toUpperCase();

    if (upper === 'REM' || upper.startsWith('REM ') || stmt.startsWith("'")) {
      return { action: 'next' };
    }
    if (upper === 'END' || upper === 'STOP') {
      return { action: 'end' };
    }
    if (upper === 'CLS') {
      ctx.dom.outputLog.innerHTML = '';
      return { action: 'next' };
    }
    if (upper === 'BEEP') {
      RetroAudio.playBeep(880, 0.14, 0.08);
      await ctx.sleep(150);
      return { action: 'next' };
    }
    if (upper.startsWith('SOUND ')) {
      const args = stmt.slice(6).split(',');
      const fRes = evalBasicExpr(args[0] || '440', vars);
      const dRes = evalBasicExpr(args[1] || '100', vars);
      if (!fRes.ok || !dRes.ok) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      const freq = Number(fRes.value) || 440;
      const dur = Math.min(2000, Math.max(20, Number(dRes.value) || 100));
      RetroAudio.playBeep(freq, dur / 1000, 0.08);
      await ctx.sleep(dur + 20);
      return { action: 'next' };
    }
    if (upper.startsWith('PLAY ')) {
      const seq = stmt.slice(5).replace(/^"|"$/g, '').trim();
      ctx.printLine(`♪ ${seq}`);
      await RetroAudio.playSequence(seq);
      return { action: 'next' };
    }
    if (upper === 'PRINT' || upper.startsWith('PRINT ') || upper.startsWith('PRINT"')) {
      const body = stmt.slice(5).trim();
      if (!body) {
        ctx.printLine('');
        return { action: 'next' };
      }
      const items = splitPrintItems(body);
      if (!items) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      let out = '';
      for (const item of items) {
        if (item.expr) {
          const res = await evalWithDial(item.expr);
          if (res.aborted) { ctx.printLine(`?BREAK IN ${ln}`); return { action: 'end' }; }
          if (!res.ok) {
            ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
            return { action: 'end' };
          }
          out += String(res.value);
        }
        if (item.sep === ',') {
          const pad = 10 - (out.length % 10);
          out += ' '.repeat(pad);
        }
      }
      ctx.printLine(out);
      return { action: 'next' };
    }
    if (upper.startsWith('INPUT')) {
      const body = stmt.slice(5).trim();
      const m = body.match(/^(?:"([^"]*)"\s*[;,]\s*)?([A-Z][A-Z0-9]*\$?)$/i);
      if (!m) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      const promptText = m[1] !== undefined ? m[1] : '? ';
      const varName = m[2].toUpperCase();
      state.basicInputPrompt = promptText;
      const userVal = await new Promise((resolve) => {
        state.mode = 'BASIC_INPUT';
        state.basicInputResolver = resolve;
        ctx.setBusy(false);
      });
      state.mode = 'BASIC';
      state.basicInputPrompt = null;
      ctx.setBusy(true);
      if (!state.isOn) return { action: 'end' };
      ctx.printLine(`${promptText}${userVal}`);
      if (varName.endsWith('$')) {
        vars[varName] = String(userVal);
      } else {
        const num = Number(String(userVal).replace(',', '.'));
        vars[varName] = Number.isFinite(num) ? num : 0;
      }
      return { action: 'next' };
    }
    if (upper.startsWith('GOTO ')) {
      const target = Number(stmt.slice(5).trim());
      const idx = lineNums.indexOf(target);
      if (!Number.isFinite(target) || idx === -1) {
        ctx.printLine(`?UNDEF'D STATEMENT IN ${ln}`);
        return { action: 'end' };
      }
      return { action: 'jump', pc: idx };
    }
    if (upper.startsWith('GOSUB ')) {
      const target = Number(stmt.slice(6).trim());
      const idx = lineNums.indexOf(target);
      if (!Number.isFinite(target) || idx === -1) {
        ctx.printLine(`?UNDEF'D STATEMENT IN ${ln}`);
        return { action: 'end' };
      }
      gosubStack.push(pc + 1);
      return { action: 'jump', pc: idx };
    }
    if (upper === 'RETURN') {
      if (!gosubStack.length) {
        ctx.printLine(`?RETURN WITHOUT GOSUB IN ${ln}`);
        return { action: 'end' };
      }
      return { action: 'jump', pc: gosubStack.pop() };
    }
    if (upper.startsWith('FOR ')) {
      const m = stmt.match(/^FOR\s+([A-Z][A-Z0-9]*)\s*=\s*(.+?)\s+TO\s+(.+?)(?:\s+STEP\s+(.+))?$/i);
      if (!m) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      const vName = m[1].toUpperCase();
      const startRes = evalBasicExpr(m[2], vars);
      const limitRes = evalBasicExpr(m[3], vars);
      const stepRes = m[4] !== undefined ? evalBasicExpr(m[4], vars) : { ok: true, value: 1 };
      if (!startRes.ok || !limitRes.ok || !stepRes.ok) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      const startVal = Number(startRes.value);
      const limitVal = Number(limitRes.value);
      const stepVal = Number(stepRes.value);
      if (!Number.isFinite(stepVal) || stepVal === 0) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      vars[vName] = startVal;
      const shouldSkip = (stepVal > 0 && startVal > limitVal) || (stepVal < 0 && startVal < limitVal);
      if (shouldSkip) {
        const nextPc = findMatchingNextPc(lineNums, state.basicProgram, pc, vName);
        if (nextPc === -1) {
          ctx.printLine(`?FOR WITHOUT NEXT IN ${ln}`);
          return { action: 'end' };
        }
        return { action: 'jump', pc: nextPc + 1 };
      }
      forStack.push({ vName, limit: limitVal, step: stepVal, returnPc: pc });
      return { action: 'next' };
    }
    if (upper === 'NEXT' || upper.startsWith('NEXT ')) {
      const m = upper.match(/^NEXT(?:\s+([A-Z][A-Z0-9]*))?$/);
      if (!m) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      if (!forStack.length) {
        ctx.printLine(`?NEXT WITHOUT FOR IN ${ln}`);
        return { action: 'end' };
      }
      const reqName = m[1] || null;
      const top = forStack[forStack.length - 1];
      if (reqName && top.vName !== reqName) {
        ctx.printLine(`?NEXT WITHOUT FOR IN ${ln}`);
        return { action: 'end' };
      }
      vars[top.vName] = Number(vars[top.vName] || 0) + top.step;
      const keepLooping = top.step > 0
        ? vars[top.vName] <= top.limit
        : vars[top.vName] >= top.limit;
      if (keepLooping) {
        return { action: 'jump', pc: top.returnPc + 1 };
      }
      forStack.pop();
      return { action: 'next' };
    }
    if (upper.startsWith('IF ')) {
      const m = stmt.match(/^IF\s+(.+?)\s+THEN\s+(.+)$/i);
      if (!m) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      const condRes = await evalWithDial(m[1], true);
      if (condRes.aborted) { ctx.printLine(`?BREAK IN ${ln}`); return { action: 'end' }; }
      if (!condRes.ok) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      if (condRes.value) {
        const thenPart = m[2].trim();
        if (/^\d+$/.test(thenPart)) {
          const idx = lineNums.indexOf(Number(thenPart));
          if (idx === -1) {
            ctx.printLine(`?UNDEF'D STATEMENT IN ${ln}`);
            return { action: 'end' };
          }
          return { action: 'jump', pc: idx };
        }
        return await execStatement(thenPart, ln);
      }
      return { action: 'next' };
    }
    if (upper.startsWith('LET ') || /^[A-Z][A-Z0-9]*\$?\s*=/.test(upper)) {
      const cleanAssign = upper.startsWith('LET ') ? stmt.slice(4) : stmt;
      const eqIdx = cleanAssign.indexOf('=');
      if (eqIdx === -1) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      const vName = cleanAssign.slice(0, eqIdx).trim().toUpperCase();
      if (!/^[A-Z][A-Z0-9]*\$?$/.test(vName)) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      const valRes = await evalWithDial(cleanAssign.slice(eqIdx + 1));
      if (valRes.aborted) { ctx.printLine(`?BREAK IN ${ln}`); return { action: 'end' }; }
      if (!valRes.ok) {
        ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
        return { action: 'end' };
      }
      vars[vName] = vName.endsWith('$') ? String(valRes.value) : valRes.value;
      return { action: 'next' };
    }

    ctx.printLine(`?SYNTAX ERROR IN ${ln}`);
    return { action: 'end' };
  };

  while (pc < lineNums.length && state.isOn) {
    if (state.basicBreakRequested) {
      ctx.printLine(`?BREAK IN ${lineNums[pc]}`);
      break;
    }
    if (++steps > 5000) {
      ctx.printLine('?BREAK: LIMITE DE LOOP');
      break;
    }

    const ln = lineNums[pc];
    const result = await execStatement(state.basicProgram[ln], ln);
    if (result.action === 'end') break;
    if (result.action === 'jump') {
      pc = result.pc;
      continue;
    }

    pc++;
    if (steps % 25 === 0) await ctx.sleep(8);
  }

  state.basicRunning = false;
  state.basicBreakRequested = false;
  ctx.setBusy(false);
}

export function handleBasicInput(trimmed, state, ctx) {
  if (!trimmed) return;

  const numbered = trimmed.match(/^(\d+)\s*(.*)$/);
  if (numbered) {
    const ln = parseInt(numbered[1], 10);
    if (!numbered[2]) delete state.basicProgram[ln];
    else state.basicProgram[ln] = numbered[2];
    return;
  }

  const cmd = trimmed.split(/\s+/)[0].toUpperCase();
  const argStr = trimmed.slice(cmd.length).trim();

  if (cmd === 'HELP') {
    ctx.printLine('BASIC: <num> <cmd> | LIST | RUN | NEW | DIAL("555-XXXX") | SAVE "ARQ.BAS" | LOAD "ARQ.BAS" | FILES | SYSTEM');
  } else if (cmd === 'LIST') {
    Object.keys(state.basicProgram).map(Number).sort((a, b) => a - b)
      .forEach((n) => ctx.printLine(`${n} ${state.basicProgram[n]}`));
  } else if (cmd === 'NEW') {
    state.basicProgram = {};
    ctx.printLine('Memoria limpa.');
  } else if (cmd === 'RUN') {
    runBasicProgram(state, ctx);
  } else if (cmd === 'FILES') {
    const dir = getDirAtPath(state.currentDrive, state.currentPath, state, ctx);
    if (dir) ctx.printLine(Object.keys(dir.children).join('   '));
  } else if (cmd === 'SAVE') {
    const cleanName = argStr.replace(/^["']|["']$/g, '').trim() || 'PROG.BAS';
    const res = resolvePath(cleanName, state, ctx);
    if (res.driveError || !res.parent) {
      ctx.printLine('?DEVICE IO ERROR');
      return;
    }
    if (res.node && (res.node.type === 'dir' || res.node.readonly)) {
      ctx.printLine('?ACCESS DENIED');
      return;
    }
    const content = Object.keys(state.basicProgram).map(Number).sort((a, b) => a - b)
      .map((n) => `${n} ${state.basicProgram[n]}`).join('\n');
    const usage = calcDiskUsage(state.drives[res.drive]);
    const prevBytes = res.node ? String(res.node.content || '').length : 0;
    const free = Math.max(0, FLOPPY_CAPACITY_BYTES - (usage.bytes - prevBytes));
    if (content.length > free) {
      ctx.printLine(`?DISK FULL (${free} B livres em ${res.drive}:)`);
      return;
    }
    res.parent.children[res.name] = {
      type: 'file',
      date: getDosDate(),
      readonly: false,
      hidden: false,
      content
    };
    saveAllStorage(state);
    RetroAudio.playFloppyRead(3);
    ctx.printLine(`Salvo em ${res.drive}:\\${res.fullPath.join('\\')} (${content.length} B)`);
  } else if (cmd === 'LOAD') {
    const cleanName = argStr.replace(/^["']|["']$/g, '').trim();
    if (!cleanName) {
      ctx.printLine('?FILE NOT FOUND');
      return;
    }
    const res = resolvePath(cleanName, state, ctx);
    if (res.driveError || !res.node || res.node.type !== 'file') {
      ctx.printLine('?FILE NOT FOUND');
      return;
    }
    state.basicProgram = {};
    String(res.node.content || '').split(/\r?\n/).forEach((l) => {
      const m = l.trim().match(/^(\d+)\s+(.+)$/);
      if (m) state.basicProgram[parseInt(m[1], 10)] = m[2];
    });
    RetroAudio.playFloppyRead(3);
    ctx.printLine(`Carregado: ${res.drive}:\\${res.fullPath.join('\\')}`);
  } else if (cmd === 'SYSTEM' || cmd === 'EXIT') {
    state.mode = 'SHELL';
    if (state.osType === 'ROM_BASIC') state.osType = 'DOS';
  } else if (cmd === 'PRINT') {
    const items = splitPrintItems(argStr);
    if (!items) {
      ctx.printLine('?SYNTAX ERROR');
      return;
    }
    let out = '';
    for (const item of items) {
      if (item.expr) {
        const res = evalBasicExpr(item.expr, {});
        if (!res.ok) { ctx.printLine('?SYNTAX ERROR'); return; }
        out += String(res.value);
      }
      if (item.sep === ',') out += ' '.repeat(10 - (out.length % 10));
    }
    ctx.printLine(out);
  } else if (cmd === 'BEEP') {
    RetroAudio.playBeep(880, 0.14, 0.08);
  } else {
    ctx.printLine('?SYNTAX ERROR');
  }
}
