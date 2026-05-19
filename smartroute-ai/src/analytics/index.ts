import Database from 'better-sqlite3';
import * as fs from 'fs';
import { getDbPath, getDataDir } from '../config';

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (db) return db;

  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = getDbPath();
  db = new Database(dbPath);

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

export interface DecisionLog {
  promptPreview: string;
  taskType: string;
  complexity: number;
  selectedTool: string;
  selectedModel: string;
  executionTimeMs: number;
  success: boolean;
  fallbackUsed: boolean;
}

export function logDecision(log: DecisionLog): void {
  try {
    const database = getDb();

    // Insert routing decision
    const stmt = database.prepare(`
      INSERT INTO routing_decisions (prompt_preview, task_type, complexity, selected_tool, selected_model, execution_time_ms, success, fallback_used)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      log.promptPreview.substring(0, 100),
      log.taskType,
      log.complexity,
      log.selectedTool,
      log.selectedModel,
      log.executionTimeMs,
      log.success ? 1 : 0,
      log.fallbackUsed ? 1 : 0
    );

    // Update daily stats
    const today = new Date().toISOString().split('T')[0];
    const existingDay = database.prepare('SELECT * FROM daily_stats WHERE date = ?').get(today) as any;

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
      `).get(today) as any;

      const mostCommon = taskCounts?.task_type || log.taskType;

      database.prepare(`
        UPDATE daily_stats SET total_requests = ?, claude_requests = ?, codex_requests = ?, avg_complexity = ?, most_common_task = ?
        WHERE date = ?
      `).run(newTotal, newClaude, newCodex, Math.round(newAvg * 100) / 100, mostCommon, today);
    } else {
      database.prepare(`
        INSERT INTO daily_stats (date, total_requests, claude_requests, codex_requests, avg_complexity, most_common_task)
        VALUES (?, 1, ?, ?, ?, ?)
      `).run(
        today,
        log.selectedTool === 'claude' ? 1 : 0,
        log.selectedTool === 'codex' ? 1 : 0,
        log.complexity,
        log.taskType
      );
    }
  } catch (err: any) {
    // Analytics should never crash the main app
    if (process.env.SMARTROUTE_DEBUG) {
      console.error('[smartroute] Analytics error:', err.message);
    }
  }
}

export interface DayStats {
  date: string;
  total_requests: number;
  claude_requests: number;
  codex_requests: number;
  avg_complexity: number;
  most_common_task: string;
}

export function getStatsToday(): DayStats | null {
  try {
    const database = getDb();
    const today = new Date().toISOString().split('T')[0];
    return database.prepare('SELECT * FROM daily_stats WHERE date = ?').get(today) as DayStats | undefined ?? null;
  } catch {
    return null;
  }
}

export function getStatsWeek(): DayStats[] {
  try {
    const database = getDb();
    return database.prepare(
      "SELECT * FROM daily_stats WHERE date >= date('now', '-7 days') ORDER BY date DESC"
    ).all() as DayStats[];
  } catch {
    return [];
  }
}

export interface HistoryEntry {
  id: number;
  timestamp: string;
  prompt_preview: string;
  task_type: string;
  complexity: number;
  selected_tool: string;
  selected_model: string;
  execution_time_ms: number;
  success: number;
  fallback_used: number;
}

export function getHistory(limit: number): HistoryEntry[] {
  try {
    const database = getDb();
    return database.prepare(
      'SELECT * FROM routing_decisions ORDER BY id DESC LIMIT ?'
    ).all(limit) as HistoryEntry[];
  } catch {
    return [];
  }
}

export interface ModelUsage {
  model: string;
  count: number;
}

export function getTodayModelUsage(): ModelUsage[] {
  try {
    const database = getDb();
    const today = new Date().toISOString().split('T')[0];
    return database.prepare(`
      SELECT selected_model as model, COUNT(*) as count 
      FROM routing_decisions 
      WHERE date(timestamp) = ? 
      GROUP BY selected_model 
      ORDER BY count DESC
    `).all(today) as ModelUsage[];
  } catch {
    return [];
  }
}

export interface TaskTypeUsage {
  task_type: string;
  count: number;
}

export function getTodayTaskUsage(): TaskTypeUsage[] {
  try {
    const database = getDb();
    const today = new Date().toISOString().split('T')[0];
    return database.prepare(`
      SELECT task_type, COUNT(*) as count 
      FROM routing_decisions 
      WHERE date(timestamp) = ? 
      GROUP BY task_type 
      ORDER BY count DESC
    `).all(today) as TaskTypeUsage[];
  } catch {
    return [];
  }
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

export function initDb(): void {
  getDb();
}
