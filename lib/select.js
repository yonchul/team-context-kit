'use strict';

const { emitKeypressEvents } = require('node:readline');

// A terminal list: arrow keys (or j/k) move, a digit jumps, Enter picks. No dependencies.
function select(question, items, { input = process.stdin, output = process.stdout, initial = 0 } = {}) {
  emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();
  let index = items[initial] ? initial : 0;
  const width = Math.max(20, (output.columns || 80) - 3);
  const fit = text => text.length > width ? text.slice(0, width - 1) + '…' : text;
  const title = question.replace(/^\n+/, '');
  const draw = first => {
    if (!first) output.write('\x1b[' + items.length + 'A');
    for (const [position, item] of items.entries()) {
      output.write('\x1b[2K\r' + (position === index ? '\x1b[36m❯ ' + fit(item.label) + '\x1b[0m' : '  ' + fit(item.label)) + '\n');
    }
  };
  output.write(question + ' \x1b[2m(↑/↓, Enter)\x1b[0m\n\x1b[?25l');
  draw(true);
  return new Promise((resolve, reject) => {
    const done = () => {
      input.removeListener('keypress', onKey);
      input.setRawMode(false);
      input.pause();
      output.write('\x1b[?25h');
    };
    function onKey(text, key = {}) {
      if (key.ctrl && key.name === 'c') {
        done();
        output.write('\n');
        reject(new Error('Stopped'));
        return;
      }
      if (key.name === 'return' || key.name === 'enter') {
        done();
        // Collapse the list to one line with the answer.
        output.write('\x1b[' + (items.length + 1) + 'A\r\x1b[J' + title + ' \x1b[36m' + fit(items[index].label) + '\x1b[0m\n');
        resolve(items[index].value);
        return;
      }
      if (key.name === 'up' || key.name === 'k') index = (index - 1 + items.length) % items.length;
      else if (key.name === 'down' || key.name === 'j') index = (index + 1) % items.length;
      else if (/^[1-9]$/.test(text ?? '') && Number(text) <= items.length) index = Number(text) - 1;
      else return;
      draw();
    }
    input.on('keypress', onKey);
  });
}

// A terminal checklist: arrows move, Space marks, a marks or clears all, Enter confirms.
function multiSelect(question, items, { input = process.stdin, output = process.stdout, checked = [] } = {}) {
  emitKeypressEvents(input);
  input.setRawMode(true);
  input.resume();
  let index = 0;
  const marked = new Set(items.map((item, position) => checked.includes(item.value) ? position : -1).filter(position => position >= 0));
  const width = Math.max(20, (output.columns || 80) - 5);
  const fit = text => text.length > width ? text.slice(0, width - 1) + '…' : text;
  const title = question.replace(/^\n+/, '');
  const draw = first => {
    if (!first) output.write('\x1b[' + items.length + 'A');
    for (const [position, item] of items.entries()) {
      const box = marked.has(position) ? '\x1b[32m◉\x1b[0m ' : '◯ ';
      const label = fit(item.label);
      output.write('\x1b[2K\r' + (position === index ? '\x1b[36m❯\x1b[0m ' + box + '\x1b[36m' + label + '\x1b[0m' : '  ' + box + label) + '\n');
    }
  };
  output.write(question + ' \x1b[2m(↑/↓ move, Space mark, a all, Enter confirm)\x1b[0m\n\x1b[?25l');
  draw(true);
  return new Promise((resolve, reject) => {
    const done = () => {
      input.removeListener('keypress', onKey);
      input.setRawMode(false);
      input.pause();
      output.write('\x1b[?25h');
    };
    function onKey(text, key = {}) {
      if (key.ctrl && key.name === 'c') {
        done();
        output.write('\n');
        reject(new Error('Stopped'));
        return;
      }
      if (key.name === 'return' || key.name === 'enter') {
        done();
        const chosen = items.filter((item, position) => marked.has(position));
        output.write('\x1b[' + (items.length + 1) + 'A\r\x1b[J' + title + ' \x1b[36m' +
          fit(chosen.map(item => item.label).join(', ') || 'none') + '\x1b[0m\n');
        resolve(chosen.map(item => item.value));
        return;
      }
      if (key.name === 'up' || key.name === 'k') index = (index - 1 + items.length) % items.length;
      else if (key.name === 'down' || key.name === 'j') index = (index + 1) % items.length;
      else if (key.name === 'space') {
        if (marked.has(index)) marked.delete(index);
        else marked.add(index);
      } else if (text === 'a') {
        if (marked.size === items.length) marked.clear();
        else items.forEach((item, position) => marked.add(position));
      } else return;
      draw();
    }
    input.on('keypress', onKey);
  });
}

function wrap(text, width) {
  const lines = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (word.length > width) {
      if (line) lines.push(line);
      lines.push(word.slice(0, width));
      word = word.slice(width);
      line = '';
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= width) line += ' ' + word;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line || !lines.length) lines.push(line);
  return lines;
}

// A framed note above a question:
// ┌─ Title ──────┐
// │ text         │
// └──────────────┘
function frame(title, lines, { columns = 80, color = false } = {}) {
  const inner = Math.max(30, Math.min(72, columns - 4));
  const body = lines.flatMap(line => wrap(line, inner));
  const dim = text => color ? '\x1b[2m' + text + '\x1b[0m' : text;
  const name = color ? '\x1b[1;36m' + title + '\x1b[0m' : title;
  return [
    dim('┌─ ') + name + dim(' ' + '─'.repeat(Math.max(1, inner - title.length - 1)) + '┐'),
    ...body.map(line => dim('│ ') + line.padEnd(inner) + dim(' │')),
    dim('└' + '─'.repeat(inner + 2) + '┘'),
  ].join('\n');
}

module.exports = { select, multiSelect, frame, wrap };
