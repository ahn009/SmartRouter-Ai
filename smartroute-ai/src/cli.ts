import { Command } from 'commander';
import * as readline from 'readline';
import { classify, TaskType } from './classifier';
import { route, RoutingDecision, RoutingOptions } from './router';
import { loadConfig, SmartRouteConfig } from './config';
import {
  getActiveSession,
  shouldKeepSession,
  createSession,
  updateSession,
  cleanupExpiredSessions,
} from './session';
import { executeWithFallback } from './fallback';
import { logDecision } from './analytics';
import { formatTodayStats, formatWeeklyStats, formatHistory } from './analytics/reporter';
import { runSetup } from './setup';
import { execSync } from 'child_process';
import { diagnoseProviders } from './providers/doctor';
import { getConfigPath } from './config';
import * as fs from 'fs';
import YAML from 'yaml';

const VERSION = '1.0.0';

async function handlePrompt(
  prompt: string,
  options: {
    prefer?: string;
    model?: string;
    budget?: string;
    dryRun?: boolean;
    verbose?: boolean;
  },
  config: SmartRouteConfig
): Promise<void> {
  // Get chalk dynamically
  let chalk: any;
  try {
    const mod = await import('chalk');
    chalk = mod.default || mod;
  } catch {
    const noop = (s: string) => s;
    chalk = new Proxy(noop as any, { get: () => noop });
  }

  // Classify the prompt
  const session = getActiveSession(config.routing.session_timeout_min);
  const previousTaskType = session?.taskType;
  const classification = classify(prompt, previousTaskType);

  // Build routing options
  const routingOpts: RoutingOptions = {};
  if (typeof options.prefer === 'string' && options.prefer.trim()) {
    routingOpts.preferTool = options.prefer;
  }
  if (options.model) {
    routingOpts.forceModel = options.model;
  }
  if (options.budget === 'fast' || options.budget === 'balanced' || options.budget === 'quality') {
    routingOpts.budget = options.budget;
  }

  // Check session affinity
  let decision: RoutingDecision;
  if (session && shouldKeepSession(session, classification.taskType, config.routing.session_timeout_min)) {
    // Keep the same tool+model for session affinity
    decision = {
      tool: session.tool,
      model: session.model,
      reason: `Session affinity (session ${session.id.substring(0, 8)})`,
    };

    // But allow explicit user overrides
    if (options.prefer || options.model) {
      decision = route(classification, prompt, config, routingOpts);
    }
  } else {
    decision = route(classification, prompt, config, routingOpts);
  }

  // Verbose output
  if (options.verbose) {
    console.error(chalk.dim(`[smartroute] Task: ${classification.taskType} | Complexity: ${classification.complexity} | Confidence: ${classification.confidence}`));
    console.error(chalk.dim(`[smartroute] Route: ${decision.tool}/${decision.model} | Reason: ${decision.reason}`));
    if (session) {
      console.error(chalk.dim(`[smartroute] Session: ${session.id.substring(0, 8)} (${session.promptCount} prompts)`));
    }
  }

  // Dry run - show decision and exit
  if (options.dryRun) {
    console.log(`\n  task=${classification.taskType}, complexity=${classification.complexity}, tool=${decision.tool}, model=${decision.model}`);
    console.log(`  reason: ${decision.reason}`);
    console.log(`  confidence: ${classification.confidence}`);
    if (options.verbose) {
      console.log(`  scores:`, JSON.stringify(classification.details.scores, null, 2));
      console.log(`  context:`, JSON.stringify(classification.details.contextSignals, null, 2));
      console.log(`  complexity factors:`, JSON.stringify(classification.details.complexityFactors, null, 2));
    }
    return;
  }

  // Execute with fallback
  const result = await executeWithFallback(prompt, decision, config);

  // Update session
  if (session && shouldKeepSession(session, classification.taskType, config.routing.session_timeout_min)) {
    updateSession(session, classification.taskType);
  } else {
    createSession(result.finalDecision.tool, result.finalDecision.model, classification.taskType);
  }

  // Log analytics
  try {
    logDecision({
      promptPreview: prompt,
      taskType: classification.taskType,
      complexity: classification.complexity,
      selectedTool: result.finalDecision.tool,
      selectedModel: result.finalDecision.model,
      executionTimeMs: result.executionTimeMs,
      success: result.success,
      fallbackUsed: result.fallbackUsed,
    });
  } catch {
    // Analytics should never crash the app
  }

  // Clean up expired sessions periodically
  try {
    cleanupExpiredSessions(config.routing.session_timeout_min);
  } catch {
    // ignore
  }

  if (!result.success && result.error) {
    console.error(`\n[smartroute] Error: ${result.error}`);
    process.exitCode = 1;
  }
}

async function runInteractive(options: any, config: SmartRouteConfig): Promise<void> {
  let chalk: any;
  try {
    const mod = await import('chalk');
    chalk = mod.default || mod;
  } catch {
    const noop = (s: string) => s;
    chalk = new Proxy(noop as any, { get: () => noop });
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stderr,
    prompt: chalk.cyan('smartroute> '),
  });

  console.error(chalk.bold.cyan('\n  SmartRoute Interactive Mode'));
  console.error(chalk.dim('  Type your prompt and press Enter. Type "exit" or Ctrl+C to quit.\n'));

  rl.prompt();

  rl.on('line', async (line: string) => {
    const input = line.trim();
    if (!input) {
      rl.prompt();
      return;
    }
    if (input === 'exit' || input === 'quit') {
      rl.close();
      return;
    }

    await handlePrompt(input, options, config);
    console.log(''); // blank line after output
    rl.prompt();
  });

  rl.on('close', () => {
    console.error(chalk.dim('\n  Goodbye!\n'));
    process.exit(0);
  });
}

async function runDoctor(providerMode = false, fixMode = false): Promise<void> {
  let chalk: any;
  try {
    const mod = await import('chalk');
    chalk = mod.default || mod;
  } catch {
    const noop = (s: string) => s;
    chalk = new Proxy(noop as any, { get: () => noop });
  }

  console.log(chalk.bold.cyan('\n  SmartRoute Doctor\n'));

  // Check Node version
  const nodeVersion = process.version;
  const major = parseInt(nodeVersion.slice(1).split('.')[0]);
  if (major >= 20) {
    console.log(`  ${chalk.green('✓')} Node.js ${nodeVersion}`);
  } else {
    console.log(`  ${chalk.red('✗')} Node.js ${nodeVersion} (need >= 20)`);
  }

  // Check tools
  for (const tool of ['claude', 'codex', 'gemini', 'jules']) {
    try {
      const path = execSync(`which ${tool} 2>/dev/null`, { encoding: 'utf-8' }).trim();
      console.log(`  ${chalk.green('✓')} ${tool}: ${path}`);
    } catch {
      console.log(`  ${chalk.red('✗')} ${tool}: not found`);
    }
  }

  // Check config
  try {
    const config = loadConfig();
    console.log(`  ${chalk.green('✓')} Config loaded`);
    console.log(`    Default tool: ${config.routing.default_tool}`);
    console.log(`    Strategy: ${config.routing.strategy}`);
    console.log(`    Claude enabled: ${config.tools.claude.enabled}`);
    console.log(`    Codex enabled: ${config.tools.codex.enabled}`);
  } catch (err: any) {
    console.log(`  ${chalk.red('✗')} Config error: ${err.message}`);
  }

  // Check analytics DB
  try {
    const { getStatsToday } = await import('./analytics');
    getStatsToday();
    console.log(`  ${chalk.green('✓')} Analytics DB accessible`);
  } catch (err: any) {
    console.log(`  ${chalk.yellow('!')} Analytics DB: ${err.message}`);
  }

  if (providerMode) {
    const config = loadConfig();
    const results = await diagnoseProviders(config);
    console.log(chalk.bold('\n  Provider diagnostics:\n'));
    for (const r of results) {
      const mark = r.enabled && r.installed && r.nonInteractiveOk && r.authLikelyOk ? chalk.green('✓') : chalk.yellow('!');
      console.log(`  ${mark} ${r.provider} | enabled=${r.enabled} installed=${r.installed} nonInteractive=${r.nonInteractiveOk} auth=${r.authLikelyOk}`);
      if (r.version) console.log(`    version: ${r.version}`);
      if (r.notes.length) console.log(`    notes: ${r.notes.join('; ')}`);
    }

    if (fixMode) {
      const good = results.find((r) => r.enabled && r.installed && r.authLikelyOk && r.nonInteractiveOk);
      if (good) {
        const path = getConfigPath();
        const raw = fs.readFileSync(path, 'utf-8');
        const cfg = YAML.parse(raw);
        cfg.routing.default_tool = good.provider;
        if (cfg.tools?.[good.provider]?.models?.length) {
          cfg.tools[good.provider].default_model = cfg.tools[good.provider].models[0];
        }
        fs.writeFileSync(path, YAML.stringify(cfg), 'utf-8');
        console.log(`\n  Auto-fix: set default_tool=${good.provider}`);
      } else {
        console.log('\n  Auto-fix: no healthy provider found, no config changes made.');
      }
    }
  }

  console.log('');
}

export function run(binaryName = 'smartroute'): void {
  const program = new Command();

  program
    .name(binaryName)
    .description('Intelligent CLI dispatcher that routes AI tasks to Claude Code or Codex')
    .version(VERSION);

  // Default command: run a prompt
  program
    .argument('[prompt...]', 'The prompt to send to the AI tool')
    .option('--prefer <tool>', 'Force a specific tool (claude or codex)')
    .option('--model <model>', 'Force a specific model')
    .option('--budget <strategy>', 'Routing strategy: fast, balanced, quality')
    .option('--dry-run', 'Show routing decision without executing')
    .option('--verbose', 'Show classification details')
    .option('--pipe', 'Read prompt from stdin')
    .option('--interactive', 'Start REPL mode')
    .action(async (promptParts: string[], options: any) => {
      try {
        const config = loadConfig();

        if (options.interactive) {
          await runInteractive(options, config);
          return;
        }

        let prompt: string;

        if (options.pipe) {
          // Read from stdin
          prompt = await new Promise<string>((resolve) => {
            let data = '';
            process.stdin.setEncoding('utf-8');
            process.stdin.on('data', (chunk) => { data += chunk; });
            process.stdin.on('end', () => { resolve(data.trim()); });
            // If stdin is a TTY, give a timeout
            if (process.stdin.isTTY) {
              setTimeout(() => resolve(data.trim()), 100);
            }
          });
        } else {
          prompt = promptParts.join(' ').trim();
        }

        if (!prompt) {
          program.help();
          return;
        }

        await handlePrompt(prompt, options, config);
      } catch (err: any) {
        // Graceful fallback: if SmartRoute itself crashes, fall back to claude -p
        console.error(`[smartroute] Internal error: ${err.message}`);
        console.error('[smartroute] Falling back to direct claude invocation...');
        const prompt = promptParts.join(' ').trim();
        if (prompt) {
          const { spawn } = await import('child_process');
          const child = spawn('claude', ['-p', prompt], {
            stdio: 'inherit',
            env: { ...process.env },
          });
          child.on('close', (code) => {
            process.exit(code ?? 1);
          });
        } else {
          process.exit(1);
        }
      }
    });

  // Setup command
  program
    .command('setup')
    .description('Run setup wizard to check tools and create configuration')
    .action(async () => {
      await runSetup();
    });

  // Stats command
  program
    .command('stats')
    .description('Show routing analytics')
    .option('--week', 'Show weekly breakdown')
    .action(async (options: any) => {
      if (options.week) {
        console.log(await formatWeeklyStats());
      } else {
        console.log(await formatTodayStats());
      }
    });

  // History command
  program
    .command('history')
    .description('Show routing history')
    .option('--last <n>', 'Number of entries to show', '20')
    .action(async (options: any) => {
      const limit = parseInt(options.last) || 20;
      console.log(await formatHistory(limit));
    });

  // Config command
  program
    .command('config')
    .description('Open config file in default editor')
    .action(() => {
      const { getConfigPath } = require('./config');
      const configPath = getConfigPath();
      const editor = process.env.EDITOR || process.env.VISUAL || 'nano';
      const { spawnSync } = require('child_process');
      console.log(`Opening ${configPath} in ${editor}...`);
      spawnSync(editor, [configPath], { stdio: 'inherit' });
    });

  // Doctor command
  program
    .command('doctor')
    .description('Diagnose issues with SmartRoute configuration')
    .option('--providers', 'Run deep provider diagnostics (auth/non-interactive/model compatibility smoke)')
    .option('--fix', 'Attempt to auto-fix default provider/model based on diagnostics')
    .action(async (options: any) => {
      await runDoctor(Boolean(options.providers), Boolean(options.fix));
    });

  program.parse();
}
