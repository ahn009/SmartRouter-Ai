"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.run = run;
const commander_1 = require("commander");
const readline = __importStar(require("readline"));
const classifier_1 = require("./classifier");
const router_1 = require("./router");
const config_1 = require("./config");
const session_1 = require("./session");
const fallback_1 = require("./fallback");
const analytics_1 = require("./analytics");
const reporter_1 = require("./analytics/reporter");
const setup_1 = require("./setup");
const child_process_1 = require("child_process");
const VERSION = '1.0.0';
async function handlePrompt(prompt, options, config) {
    // Get chalk dynamically
    let chalk;
    try {
        const mod = await Promise.resolve().then(() => __importStar(require('chalk')));
        chalk = mod.default || mod;
    }
    catch {
        const noop = (s) => s;
        chalk = new Proxy(noop, { get: () => noop });
    }
    // Classify the prompt
    const session = (0, session_1.getActiveSession)(config.routing.session_timeout_min);
    const previousTaskType = session?.taskType;
    const classification = (0, classifier_1.classify)(prompt, previousTaskType);
    // Build routing options
    const routingOpts = {};
    if (options.prefer === 'claude' || options.prefer === 'codex') {
        routingOpts.preferTool = options.prefer;
    }
    if (options.model) {
        routingOpts.forceModel = options.model;
    }
    if (options.budget === 'fast' || options.budget === 'balanced' || options.budget === 'quality') {
        routingOpts.budget = options.budget;
    }
    // Check session affinity
    let decision;
    if (session && (0, session_1.shouldKeepSession)(session, classification.taskType, config.routing.session_timeout_min)) {
        // Keep the same tool+model for session affinity
        decision = {
            tool: session.tool,
            model: session.model,
            reason: `Session affinity (session ${session.id.substring(0, 8)})`,
        };
        // But allow explicit user overrides
        if (options.prefer || options.model) {
            decision = (0, router_1.route)(classification, prompt, config, routingOpts);
        }
    }
    else {
        decision = (0, router_1.route)(classification, prompt, config, routingOpts);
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
    const result = await (0, fallback_1.executeWithFallback)(prompt, decision, config);
    // Update session
    if (session && (0, session_1.shouldKeepSession)(session, classification.taskType, config.routing.session_timeout_min)) {
        (0, session_1.updateSession)(session, classification.taskType);
    }
    else {
        (0, session_1.createSession)(result.finalDecision.tool, result.finalDecision.model, classification.taskType);
    }
    // Log analytics
    try {
        (0, analytics_1.logDecision)({
            promptPreview: prompt,
            taskType: classification.taskType,
            complexity: classification.complexity,
            selectedTool: result.finalDecision.tool,
            selectedModel: result.finalDecision.model,
            executionTimeMs: result.executionTimeMs,
            success: result.success,
            fallbackUsed: result.fallbackUsed,
        });
    }
    catch {
        // Analytics should never crash the app
    }
    // Clean up expired sessions periodically
    try {
        (0, session_1.cleanupExpiredSessions)(config.routing.session_timeout_min);
    }
    catch {
        // ignore
    }
    if (!result.success && result.error) {
        console.error(`\n[smartroute] Error: ${result.error}`);
        process.exitCode = 1;
    }
}
async function runInteractive(options, config) {
    let chalk;
    try {
        const mod = await Promise.resolve().then(() => __importStar(require('chalk')));
        chalk = mod.default || mod;
    }
    catch {
        const noop = (s) => s;
        chalk = new Proxy(noop, { get: () => noop });
    }
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stderr,
        prompt: chalk.cyan('smartroute> '),
    });
    console.error(chalk.bold.cyan('\n  SmartRoute Interactive Mode'));
    console.error(chalk.dim('  Type your prompt and press Enter. Type "exit" or Ctrl+C to quit.\n'));
    rl.prompt();
    rl.on('line', async (line) => {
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
async function runDoctor() {
    let chalk;
    try {
        const mod = await Promise.resolve().then(() => __importStar(require('chalk')));
        chalk = mod.default || mod;
    }
    catch {
        const noop = (s) => s;
        chalk = new Proxy(noop, { get: () => noop });
    }
    console.log(chalk.bold.cyan('\n  SmartRoute Doctor\n'));
    // Check Node version
    const nodeVersion = process.version;
    const major = parseInt(nodeVersion.slice(1).split('.')[0]);
    if (major >= 20) {
        console.log(`  ${chalk.green('✓')} Node.js ${nodeVersion}`);
    }
    else {
        console.log(`  ${chalk.red('✗')} Node.js ${nodeVersion} (need >= 20)`);
    }
    // Check tools
    for (const tool of ['claude', 'codex']) {
        try {
            const path = (0, child_process_1.execSync)(`which ${tool} 2>/dev/null`, { encoding: 'utf-8' }).trim();
            console.log(`  ${chalk.green('✓')} ${tool}: ${path}`);
        }
        catch {
            console.log(`  ${chalk.red('✗')} ${tool}: not found`);
        }
    }
    // Check config
    try {
        const config = (0, config_1.loadConfig)();
        console.log(`  ${chalk.green('✓')} Config loaded`);
        console.log(`    Default tool: ${config.routing.default_tool}`);
        console.log(`    Strategy: ${config.routing.strategy}`);
        console.log(`    Claude enabled: ${config.tools.claude.enabled}`);
        console.log(`    Codex enabled: ${config.tools.codex.enabled}`);
    }
    catch (err) {
        console.log(`  ${chalk.red('✗')} Config error: ${err.message}`);
    }
    // Check analytics DB
    try {
        const { getStatsToday } = await Promise.resolve().then(() => __importStar(require('./analytics')));
        getStatsToday();
        console.log(`  ${chalk.green('✓')} Analytics DB accessible`);
    }
    catch (err) {
        console.log(`  ${chalk.yellow('!')} Analytics DB: ${err.message}`);
    }
    console.log('');
}
function run() {
    const program = new commander_1.Command();
    program
        .name('smartroute')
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
        .action(async (promptParts, options) => {
        try {
            const config = (0, config_1.loadConfig)();
            if (options.interactive) {
                await runInteractive(options, config);
                return;
            }
            let prompt;
            if (options.pipe) {
                // Read from stdin
                prompt = await new Promise((resolve) => {
                    let data = '';
                    process.stdin.setEncoding('utf-8');
                    process.stdin.on('data', (chunk) => { data += chunk; });
                    process.stdin.on('end', () => { resolve(data.trim()); });
                    // If stdin is a TTY, give a timeout
                    if (process.stdin.isTTY) {
                        setTimeout(() => resolve(data.trim()), 100);
                    }
                });
            }
            else {
                prompt = promptParts.join(' ').trim();
            }
            if (!prompt) {
                program.help();
                return;
            }
            await handlePrompt(prompt, options, config);
        }
        catch (err) {
            // Graceful fallback: if SmartRoute itself crashes, fall back to claude -p
            console.error(`[smartroute] Internal error: ${err.message}`);
            console.error('[smartroute] Falling back to direct claude invocation...');
            const prompt = promptParts.join(' ').trim();
            if (prompt) {
                const { spawn } = await Promise.resolve().then(() => __importStar(require('child_process')));
                const child = spawn('claude', ['-p', prompt], {
                    stdio: 'inherit',
                    env: { ...process.env },
                });
                child.on('close', (code) => {
                    process.exit(code ?? 1);
                });
            }
            else {
                process.exit(1);
            }
        }
    });
    // Setup command
    program
        .command('setup')
        .description('Run setup wizard to check tools and create configuration')
        .action(async () => {
        await (0, setup_1.runSetup)();
    });
    // Stats command
    program
        .command('stats')
        .description('Show routing analytics')
        .option('--week', 'Show weekly breakdown')
        .action(async (options) => {
        if (options.week) {
            console.log(await (0, reporter_1.formatWeeklyStats)());
        }
        else {
            console.log(await (0, reporter_1.formatTodayStats)());
        }
    });
    // History command
    program
        .command('history')
        .description('Show routing history')
        .option('--last <n>', 'Number of entries to show', '20')
        .action(async (options) => {
        const limit = parseInt(options.last) || 20;
        console.log(await (0, reporter_1.formatHistory)(limit));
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
        .action(async () => {
        await runDoctor();
    });
    program.parse();
}
//# sourceMappingURL=cli.js.map