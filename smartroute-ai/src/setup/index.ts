import { execSync } from 'child_process';
import * as fs from 'fs';
import { getDataDir, getConfigPath, loadConfig } from '../config';
import { initDb } from '../analytics';

interface ToolCheck {
  name: string;
  installed: boolean;
  path?: string;
  version?: string;
}

function checkTool(name: string): ToolCheck {
  try {
    const whichResult = execSync(`which ${name} 2>/dev/null`, { encoding: 'utf-8' }).trim();
    let version = '';
    try {
      version = execSync(`${name} --version 2>/dev/null`, { encoding: 'utf-8' }).trim().split('\n')[0];
    } catch {
      version = 'installed (version unknown)';
    }
    return {
      name,
      installed: true,
      path: whichResult,
      version,
    };
  } catch {
    return { name, installed: false };
  }
}

export async function runSetup(): Promise<void> {
  // Dynamic import for ESM chalk
  let chalk: any;
  try {
    const mod = await import('chalk');
    chalk = mod.default || mod;
  } catch {
    chalk = { bold: { cyan: (s: string) => s, green: (s: string) => s, red: (s: string) => s, yellow: (s: string) => s }, green: (s: string) => s, red: (s: string) => s, yellow: (s: string) => s, dim: (s: string) => s, cyan: (s: string) => s };
  }

  console.log(chalk.bold.cyan('\n  SmartRoute Setup Wizard\n'));

  // Step 1: Check tools
  console.log(chalk.bold('  Checking installed tools...\n'));

  const claudeCheck = checkTool('claude');
  const codexCheck = checkTool('codex');

  if (claudeCheck.installed) {
    console.log(`  ${chalk.green('✓')} Claude Code: ${chalk.dim(claudeCheck.version)} (${claudeCheck.path})`);
  } else {
    console.log(`  ${chalk.red('✗')} Claude Code: not found`);
    console.log(`    ${chalk.dim('Install: npm install -g @anthropic-ai/claude-code')}`);
  }

  if (codexCheck.installed) {
    console.log(`  ${chalk.green('✓')} Codex CLI: ${chalk.dim(codexCheck.version)} (${codexCheck.path})`);
  } else {
    console.log(`  ${chalk.red('✗')} Codex CLI: not found`);
    console.log(`    ${chalk.dim('Install: npm install -g @openai/codex')}`);
  }

  if (!claudeCheck.installed && !codexCheck.installed) {
    console.log(chalk.bold.red('\n  Error: Neither Claude Code nor Codex CLI is installed.'));
    console.log(chalk.yellow('  SmartRoute requires at least one AI CLI tool to function.'));
    console.log(chalk.dim('\n  Install Claude Code: npm install -g @anthropic-ai/claude-code'));
    console.log(chalk.dim('  Install Codex CLI:   npm install -g @openai/codex\n'));
    return;
  }

  // Step 2: Create data directory
  console.log(chalk.bold('\n  Setting up SmartRoute directory...\n'));

  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
    console.log(`  ${chalk.green('✓')} Created ${dataDir}`);
  } else {
    console.log(`  ${chalk.green('✓')} ${dataDir} already exists`);
  }

  // Step 3: Generate config
  const configPath = getConfigPath();
  if (!fs.existsSync(configPath)) {
    loadConfig(); // This creates the default config
    console.log(`  ${chalk.green('✓')} Generated default config at ${configPath}`);
  } else {
    console.log(`  ${chalk.green('✓')} Config already exists at ${configPath}`);
  }

  // Update config based on what's installed
  const config = loadConfig(true);
  if (!claudeCheck.installed) {
    config.tools.claude.enabled = false;
    config.routing.default_tool = 'codex';
  }
  if (!codexCheck.installed) {
    config.tools.codex.enabled = false;
    config.routing.default_tool = 'claude';
  }

  // Step 4: Initialize analytics DB
  try {
    initDb();
    console.log(`  ${chalk.green('✓')} Analytics database initialized`);
  } catch (err: any) {
    console.log(`  ${chalk.yellow('!')} Analytics database setup failed: ${err.message}`);
    console.log(`    ${chalk.dim('Analytics will be unavailable but routing will still work.')}`);
  }

  // Summary
  console.log(chalk.bold.cyan('\n  Setup Complete!\n'));
  console.log(`  Available tools: ${[
    claudeCheck.installed ? 'Claude Code' : null,
    codexCheck.installed ? 'Codex CLI' : null,
  ].filter(Boolean).join(', ')}`);
  console.log(`  Config: ${configPath}`);
  console.log(`  Data: ${dataDir}`);
  console.log(`\n  ${chalk.dim('Try:')} smartroute --dry-run "fix the bug in server.ts"`);
  console.log(`  ${chalk.dim('Or:')}  smartroute "write tests for the user service"\n`);
}
