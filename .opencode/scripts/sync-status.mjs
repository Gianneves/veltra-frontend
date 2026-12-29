#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STATUS_ORDER = ['planejada', 'PRD pronto', 'spec pronta', 'em andamento', 'concluída'];

function rank(status) {
  return STATUS_ORDER.indexOf(status);
}

function parseArgs(argv) {
  let check = false;
  let root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--check') {
      check = true;
    } else if (argv[i] === '--root') {
      root = path.resolve(argv[i + 1] ?? '');
      i += 1;
    }
  }

  return { check, root };
}

function readHeadlineStatus(file) {
  if (!fs.existsSync(file)) return null;
  const match = fs.readFileSync(file, 'utf8').match(/^> \*\*Status:\*\* (.+)$/m);
  return match ? match[1].trim() : null;
}

function readTaskStatus(file) {
  const match = fs.readFileSync(file, 'utf8').match(/^\*\*Status:\*\* (.+)$/m);
  return match ? match[1].trim() : null;
}

function replaceHeadlineStatus(content, status) {
  return content.replace(/^> \*\*Status:\*\* .+$/m, `> **Status:** ${status}`);
}

function taskFiles(featureDir) {
  const tasksDir = path.join(featureDir, 'tasks');
  if (!fs.existsSync(tasksDir)) return [];

  return fs
    .readdirSync(tasksDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(tasksDir, entry.name, 'task.md'))
    .filter((file) => fs.existsSync(file));
}

const { check, root } = parseArgs(process.argv.slice(2));
const roadmapPath = path.join(root, 'docs', 'roadmap.md');
if (!fs.existsSync(roadmapPath)) {
  console.error(`Roadmap não encontrado: ${roadmapPath}`);
  process.exit(1);
}

const roadmapLines = fs.readFileSync(roadmapPath, 'utf8').split('\n');
const changes = [];
const pendingWrites = new Map();
const pendingRoadmapLines = [...roadmapLines];

function writeChange(file, content, description) {
  pendingWrites.set(file, content);
  changes.push({ file: path.relative(root, file), description });
}

function syncHeadlineStatus(file, current, desired, description) {
  if (!file || current !== 'rascunho' || desired !== 'pronto') return;
  const content = pendingWrites.get(file) ?? fs.readFileSync(file, 'utf8');
  writeChange(
    file,
    replaceHeadlineStatus(content, desired),
    `${description}: rascunho -> pronto`,
  );
}

for (let index = 0; index < roadmapLines.length; index += 1) {
  const line = roadmapLines[index];
  const parts = line.split('|');
  if (parts.length !== 8) continue;

  const id = parts[1].trim().replace(/^`|`$/g, '');
  if (!/^F\d+$/.test(id)) continue;

  const currentStatus = parts[3].trim().replace(/^`|`$/g, '');
  const prdMatch = parts[5].match(/\[PRD\]\(([^)]+)\)/);
  const specMatch = parts[6].match(/\[Spec\]\(([^)]+)\)/);

  const prdFile = prdMatch ? path.resolve(root, 'docs', prdMatch[1]) : null;
  const specFile = specMatch ? path.resolve(root, 'docs', specMatch[1]) : null;
  const featureDir = prdFile ? path.dirname(prdFile) : specFile ? path.dirname(specFile) : null;

  const tasks = featureDir
    ? taskFiles(featureDir).map((file) => ({ file, status: readTaskStatus(file) }))
    : [];
  const taskStatuses = tasks.map((task) => task.status).filter(Boolean);

  let nextStatus = currentStatus;
  if (taskStatuses.length > 0) {
    const allDone = taskStatuses.every((status) => status === 'concluída');
    const anyStarted = taskStatuses.some(
      (status) => status === 'em andamento' || status === 'concluída',
    );

    if (allDone && rank(nextStatus) < rank('concluída')) {
      nextStatus = 'concluída';
    } else if (anyStarted && rank(nextStatus) < rank('em andamento')) {
      nextStatus = 'em andamento';
    }
  }

  if (nextStatus !== currentStatus) {
    const statusPattern = new RegExp(
      `(^\\|\\s*\`${id}\`\\s*\\|[^|]*\\|\\s*)\`[^\`]+\`(\\s*\\|)`,
    );
    pendingRoadmapLines[index] = line.replace(
      statusPattern,
      `$1\`${nextStatus}\`$2`,
    );
    changes.push({
      file: path.relative(root, roadmapPath),
      description: `${id}: ${currentStatus} -> ${nextStatus}`,
    });
  }

  if (prdFile && fs.existsSync(prdFile)) {
    syncHeadlineStatus(
      prdFile,
      readHeadlineStatus(prdFile),
      rank(nextStatus) >= rank('PRD pronto') ? 'pronto' : 'rascunho',
      `${id} PRD`,
    );
  }

  if (specFile && fs.existsSync(specFile)) {
    syncHeadlineStatus(
      specFile,
      readHeadlineStatus(specFile),
      rank(nextStatus) >= rank('spec pronta') ? 'pronto' : 'rascunho',
      `${id} spec`,
    );
  }
}

if (pendingRoadmapLines.some((line, index) => line !== roadmapLines[index])) {
  pendingWrites.set(roadmapPath, pendingRoadmapLines.join('\n'));
}

if (changes.length === 0) {
  console.log('Status já sincronizado.');
  process.exit(0);
}

for (const change of changes) {
  console.log(`${check ? 'pendente' : 'atualizado'}: ${change.file} (${change.description})`);
}

if (check) {
  process.exit(1);
}

for (const [file, content] of pendingWrites) {
  fs.writeFileSync(file, content);
}
