import {
  DayStats,
  HistoryEntry,
  getStatsToday,
  getStatsWeek,
  getHistory,
  getTodayModelUsage,
  getTodayTaskUsage,
} from './index';

// We use dynamic import for chalk (ESM)
let chalkInstance: any = null;

async function getChalk(): Promise<any> {
  if (chalkInstance) return chalkInstance;
  try {
    const mod = await import('chalk');
    chalkInstance = mod.default || mod;
    return chalkInstance;
  } catch {
    // Fallback: no-op chalk
    const noop = (s: string) => s;
    return new Proxy(noop, { get: () => noop });
  }
}

export async function formatTodayStats(): Promise<string> {
  const chalk = await getChalk();
  const stats = getStatsToday();

  if (!stats) {
    return chalk.yellow('No routing data for today yet.');
  }

  const modelUsage = getTodayModelUsage();
  const taskUsage = getTodayTaskUsage();

  const lines: string[] = [];
  lines.push(chalk.bold.cyan(`\n  SmartRoute Stats - ${stats.date}\n`));
  lines.push(`  ${chalk.bold('Total requests:')} ${stats.total_requests}`);
  lines.push(
    `  ${chalk.bold('Claude:')} ${stats.claude_requests} (${pct(stats.claude_requests, stats.total_requests)}) | ` +
    `${chalk.bold('Codex:')} ${stats.codex_requests} (${pct(stats.codex_requests, stats.total_requests)})`
  );
  lines.push(`  ${chalk.bold('Avg complexity:')} ${stats.avg_complexity}`);
  lines.push(`  ${chalk.bold('Most common task:')} ${stats.most_common_task}`);

  if (modelUsage.length > 0) {
    lines.push(`\n  ${chalk.bold('Models:')}`);
    for (const m of modelUsage) {
      const shortName = m.model.replace('claude-', '').replace('-4-5', '').replace('-4-6', '');
      lines.push(`    ${shortName}: ${m.count}`);
    }
  }

  if (taskUsage.length > 0) {
    lines.push(`\n  ${chalk.bold('Tasks:')}`);
    for (const t of taskUsage) {
      lines.push(`    ${t.task_type}: ${t.count}`);
    }
  }

  lines.push('');
  return lines.join('\n');
}

export async function formatWeeklyStats(): Promise<string> {
  const chalk = await getChalk();
  const stats = getStatsWeek();

  if (stats.length === 0) {
    return chalk.yellow('No routing data for the past week.');
  }

  const lines: string[] = [];
  lines.push(chalk.bold.cyan('\n  SmartRoute Weekly Stats\n'));
  lines.push(
    `  ${chalk.bold(pad('Date', 12))} ${pad('Total', 8)} ${pad('Claude', 8)} ${pad('Codex', 8)} ${pad('Avg Cpx', 9)} ${pad('Top Task', 16)}`
  );
  lines.push(`  ${'-'.repeat(62)}`);

  for (const day of stats) {
    lines.push(
      `  ${pad(day.date, 12)} ${pad(String(day.total_requests), 8)} ${pad(String(day.claude_requests), 8)} ${pad(String(day.codex_requests), 8)} ${pad(String(day.avg_complexity), 9)} ${pad(day.most_common_task, 16)}`
    );
  }

  // Totals
  const totals = stats.reduce(
    (acc, d) => ({
      total: acc.total + d.total_requests,
      claude: acc.claude + d.claude_requests,
      codex: acc.codex + d.codex_requests,
    }),
    { total: 0, claude: 0, codex: 0 }
  );

  lines.push(`  ${'-'.repeat(62)}`);
  lines.push(
    `  ${chalk.bold(pad('TOTAL', 12))} ${pad(String(totals.total), 8)} ${pad(String(totals.claude), 8)} ${pad(String(totals.codex), 8)}`
  );
  lines.push('');

  return lines.join('\n');
}

export async function formatHistory(limit: number): Promise<string> {
  const chalk = await getChalk();
  const entries = getHistory(limit);

  if (entries.length === 0) {
    return chalk.yellow('No routing history found.');
  }

  const lines: string[] = [];
  lines.push(chalk.bold.cyan(`\n  Last ${entries.length} Routing Decisions\n`));

  for (const entry of entries) {
    const status = entry.success ? chalk.green('OK') : chalk.red('FAIL');
    const fallback = entry.fallback_used ? chalk.yellow(' [fallback]') : '';
    const time = entry.execution_time_ms > 0 ? `${(entry.execution_time_ms / 1000).toFixed(1)}s` : '-';

    lines.push(
      `  ${chalk.dim(entry.timestamp)} ${status}${fallback} ` +
      `${chalk.bold(entry.selected_tool)}/${entry.selected_model} ` +
      `[${entry.task_type} cpx:${entry.complexity}] ${time}`
    );
    lines.push(`    ${chalk.dim(entry.prompt_preview)}`);
  }

  lines.push('');
  return lines.join('\n');
}

function pct(part: number, total: number): string {
  if (total === 0) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

function pad(str: string, len: number): string {
  return str.padEnd(len);
}
