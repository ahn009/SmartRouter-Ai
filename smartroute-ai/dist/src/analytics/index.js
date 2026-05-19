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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logDecision = logDecision;
exports.getStatsToday = getStatsToday;
exports.getStatsWeek = getStatsWeek;
exports.getHistory = getHistory;
exports.getTodayModelUsage = getTodayModelUsage;
exports.getTodayTaskUsage = getTodayTaskUsage;
exports.closeDb = closeDb;
exports.initDb = initDb;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const fs = __importStar(require("fs"));
const config_1 = require("../config");
let db = null;
function getDb() {
    if (db)
        return db;
    const dataDir = (0, config_1.getDataDir)();
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }
    const dbPath = (0, config_1.getDbPath)();
    db = new better_sqlite3_1.default(dbPath);
    // Enable WAL mode for better concurrent performance
    db.pragma('journal_mode = WAL');
    // Create tables
    db.exec(`
    CREATE TABLE IF NOT EXISTS routing_decisions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      prompt_preview TEXT,
      task_type TEXT NOT NULL,
      complexity INTEGER NOT NULL,
      selected_tool TEXT NOT NULL,
      selected_model TEXT NOT NULL,
      execution_time_ms INTEGER NOT NULL DEFAULT 0,
      success INTEGER NOT NULL DEFAULT 1,
      fallback_used INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS daily_stats (
      date TEXT PRIMARY KEY,
      total_requests INTEGER NOT NULL DEFAULT 0,
      claude_requests INTEGER NOT NULL DEFAULT 0,
      codex_requests INTEGER NOT NULL DEFAULT 0,
      avg_complexity REAL NOT NULL DEFAULT 0,
      most_common_task TEXT NOT NULL DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_routing_timestamp ON routing_decisions(timestamp);
    CREATE INDEX IF NOT EXISTS idx_daily_date ON daily_stats(date);
  `);
    return db;
}
function logDecision(log) {
    try {
        const database = getDb();
        // Insert routing decision
        const stmt = database.prepare(`
      INSERT INTO routing_decisions (prompt_preview, task_type, complexity, selected_tool, selected_model, execution_time_ms, success, fallback_used)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
        stmt.run(log.promptPreview.substring(0, 100), log.taskType, log.complexity, log.selectedTool, log.selectedModel, log.executionTimeMs, log.success ? 1 : 0, log.fallbackUsed ? 1 : 0);
        // Update daily stats
        const today = new Date().toISOString().split('T')[0];
        const existingDay = database.prepare('SELECT * FROM daily_stats WHERE date = ?').get(today);
        if (existingDay) {
            const newTotal = existingDay.total_requests + 1;
            const newClaude = existingDay.claude_requests + (log.selectedTool === 'claude' ? 1 : 0);
            const newCodex = existingDay.codex_requests + (log.selectedTool === 'codex' ? 1 : 0);
            const newAvg = ((existingDay.avg_complexity * existingDay.total_requests) + log.complexity) / newTotal;
            // Find most common task
            const taskCounts = database.prepare(`
        SELECT task_type, COUNT(*) as cnt FROM routing_decisions 
        WHERE date(timestamp) = ? 
        GROUP BY task_type 
        ORDER BY cnt DESC 
        LIMIT 1
      `).get(today);
            const mostCommon = taskCounts?.task_type || log.taskType;
            database.prepare(`
        UPDATE daily_stats SET total_requests = ?, claude_requests = ?, codex_requests = ?, avg_complexity = ?, most_common_task = ?
        WHERE date = ?
      `).run(newTotal, newClaude, newCodex, Math.round(newAvg * 100) / 100, mostCommon, today);
        }
        else {
            database.prepare(`
        INSERT INTO daily_stats (date, total_requests, claude_requests, codex_requests, avg_complexity, most_common_task)
        VALUES (?, 1, ?, ?, ?, ?)
      `).run(today, log.selectedTool === 'claude' ? 1 : 0, log.selectedTool === 'codex' ? 1 : 0, log.complexity, log.taskType);
        }
    }
    catch (err) {
        // Analytics should never crash the main app
        if (process.env.SMARTROUTE_DEBUG) {
            console.error('[smartroute] Analytics error:', err.message);
        }
    }
}
function getStatsToday() {
    try {
        const database = getDb();
        const today = new Date().toISOString().split('T')[0];
        return database.prepare('SELECT * FROM daily_stats WHERE date = ?').get(today) ?? null;
    }
    catch {
        return null;
    }
}
function getStatsWeek() {
    try {
        const database = getDb();
        return database.prepare("SELECT * FROM daily_stats WHERE date >= date('now', '-7 days') ORDER BY date DESC").all();
    }
    catch {
        return [];
    }
}
function getHistory(limit) {
    try {
        const database = getDb();
        return database.prepare('SELECT * FROM routing_decisions ORDER BY id DESC LIMIT ?').all(limit);
    }
    catch {
        return [];
    }
}
function getTodayModelUsage() {
    try {
        const database = getDb();
        const today = new Date().toISOString().split('T')[0];
        return database.prepare(`
      SELECT selected_model as model, COUNT(*) as count 
      FROM routing_decisions 
      WHERE date(timestamp) = ? 
      GROUP BY selected_model 
      ORDER BY count DESC
    `).all(today);
    }
    catch {
        return [];
    }
}
function getTodayTaskUsage() {
    try {
        const database = getDb();
        const today = new Date().toISOString().split('T')[0];
        return database.prepare(`
      SELECT task_type, COUNT(*) as count 
      FROM routing_decisions 
      WHERE date(timestamp) = ? 
      GROUP BY task_type 
      ORDER BY count DESC
    `).all(today);
    }
    catch {
        return [];
    }
}
function closeDb() {
    if (db) {
        db.close();
        db = null;
    }
}
function initDb() {
    getDb();
}
//# sourceMappingURL=index.js.map