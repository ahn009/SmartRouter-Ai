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
exports.runSetup = runSetup;
const child_process_1 = require("child_process");
const fs = __importStar(require("fs"));
const config_1 = require("../config");
const analytics_1 = require("../analytics");
function checkTool(name) {
    try {
        const whichResult = (0, child_process_1.execSync)(`which ${name} 2>/dev/null`, { encoding: 'utf-8' }).trim();
        let version = '';
        try {
            version = (0, child_process_1.execSync)(`${name} --version 2>/dev/null`, { encoding: 'utf-8' }).trim().split('\n')[0];
        }
        catch {
            version = 'installed (version unknown)';
        }
        return {
            name,
            installed: true,
            path: whichResult,
            version,
        };
    }
    catch {
        return { name, installed: false };
    }
}
async function runSetup() {
    // Dynamic import for ESM chalk
    let chalk;
    try {
        const mod = await Promise.resolve().then(() => __importStar(require('chalk')));
        chalk = mod.default || mod;
    }
    catch {
        chalk = { bold: { cyan: (s) => s, green: (s) => s, red: (s) => s, yellow: (s) => s }, green: (s) => s, red: (s) => s, yellow: (s) => s, dim: (s) => s, cyan: (s) => s };
    }
    console.log(chalk.bold.cyan('\n  SmartRoute Setup Wizard\n'));
    // Step 1: Check tools
    console.log(chalk.bold('  Checking installed tools...\n'));
    const claudeCheck = checkTool('claude');
    const codexCheck = checkTool('codex');
    if (claudeCheck.installed) {
        console.log(`  ${chalk.green('✓')} Claude Code: ${chalk.dim(claudeCheck.version)} (${claudeCheck.path})`);
    }
    else {
        console.log(`  ${chalk.red('✗')} Claude Code: not found`);
        console.log(`    ${chalk.dim('Install: npm install -g @anthropic-ai/claude-code')}`);
    }
    if (codexCheck.installed) {
        console.log(`  ${chalk.green('✓')} Codex CLI: ${chalk.dim(codexCheck.version)} (${codexCheck.path})`);
    }
    else {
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
    const dataDir = (0, config_1.getDataDir)();
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
        console.log(`  ${chalk.green('✓')} Created ${dataDir}`);
    }
    else {
        console.log(`  ${chalk.green('✓')} ${dataDir} already exists`);
    }
    // Step 3: Generate config
    const configPath = (0, config_1.getConfigPath)();
    if (!fs.existsSync(configPath)) {
        (0, config_1.loadConfig)(); // This creates the default config
        console.log(`  ${chalk.green('✓')} Generated default config at ${configPath}`);
    }
    else {
        console.log(`  ${chalk.green('✓')} Config already exists at ${configPath}`);
    }
    // Update config based on what's installed
    const config = (0, config_1.loadConfig)(true);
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
        (0, analytics_1.initDb)();
        console.log(`  ${chalk.green('✓')} Analytics database initialized`);
    }
    catch (err) {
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
//# sourceMappingURL=index.js.map