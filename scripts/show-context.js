#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
};

function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    return null;
  }
}

function printSection(title, content, color = colors.cyan) {
  console.log(`\n${color}${colors.bright}${'='.repeat(60)}${colors.reset}`);
  console.log(`${color}${colors.bright}${title}${colors.reset}`);
  console.log(`${color}${'='.repeat(60)}${colors.reset}\n`);
  if (content) {
    console.log(content);
  }
}

function main() {
  const rootDir = path.join(__dirname, '..');
  const memoryBankDir = path.join(rootDir, 'memory-bank');

  console.clear();
  
  printSection('🚀 CHESS TRACKER - PROJECT CONTEXT', '', colors.green);

  // Project Brief
  const brief = readFile(path.join(memoryBankDir, 'projectbrief.md'));
  if (brief) {
    printSection('📌 PROJECT BRIEF', brief.trim(), colors.cyan);
  }

  // Active Context (Most Important)
  const activeContext = readFile(path.join(memoryBankDir, 'activeContext.md'));
  if (activeContext) {
    printSection('⚡ ACTIVE CONTEXT (READ THIS FIRST!)', activeContext, colors.yellow);
  }

  // Current Backlog
  const plan = readFile(path.join(rootDir, 'PLAN.md'));
  if (plan) {
    // Extract just the backlog section
    const backlogMatch = plan.match(/## Backlog 📋([\s\S]*?)(?=##|$)/);
    if (backlogMatch) {
      printSection('📋 CURRENT BACKLOG', backlogMatch[0].trim(), colors.blue);
    }
  }

  // Quick Stats from Progress
  const progress = readFile(path.join(memoryBankDir, 'progress.md'));
  if (progress) {
    // Extract metrics section
    const metricsMatch = progress.match(/## Metrics([\s\S]*?)(?=##|$)/);
    if (metricsMatch) {
      printSection('📊 PROGRESS METRICS', metricsMatch[0].trim(), colors.magenta);
    }
  }

  // Footer
  console.log(`\n${colors.green}${colors.bright}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.green}${colors.bright}📚 For more details, check:${colors.reset}`);
  console.log(`   ${colors.cyan}memory-bank/systemPatterns.md${colors.reset} - Architecture & patterns`);
  console.log(`   ${colors.cyan}memory-bank/techContext.md${colors.reset} - Tech stack & commands`);
  console.log(`   ${colors.cyan}CLAUDE.md${colors.reset} - Development rules`);
  console.log(`${colors.green}${'='.repeat(60)}${colors.reset}\n`);
}

main();
