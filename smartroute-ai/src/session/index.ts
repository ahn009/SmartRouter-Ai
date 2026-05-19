import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { TaskType } from '../classifier';
import { getSessionsDir } from '../config';

export interface Session {
  id: string;
  tool: 'claude' | 'codex';
  model: string;
  taskType: TaskType;
  lastActivity: number; // Unix timestamp ms
  createdAt: number;
  promptCount: number;
}

const DRASTIC_CHANGE_MAP: Record<TaskType, TaskType[]> = {
  debugging: ['documentation', 'explanation'],
  code_generation: ['documentation', 'code_review'],
  refactoring: ['documentation', 'quick_answer', 'explanation'],
  explanation: ['debugging', 'refactoring', 'code_generation'],
  test_writing: ['documentation', 'explanation'],
  documentation: ['debugging', 'refactoring', 'code_generation'],
  code_review: ['documentation', 'quick_answer'],
  quick_answer: ['refactoring', 'code_generation'],
};

function getSessionFilePath(): string {
  return path.join(getSessionsDir(), 'current.json');
}

function isDrasticChange(oldType: TaskType, newType: TaskType): boolean {
  if (oldType === newType) return false;
  const drasticTargets = DRASTIC_CHANGE_MAP[oldType] || [];
  return drasticTargets.includes(newType);
}

export function getActiveSession(timeoutMinutes: number): Session | null {
  const filePath = getSessionFilePath();

  if (!fs.existsSync(filePath)) return null;

  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const session: Session = JSON.parse(raw);

    const now = Date.now();
    const elapsed = now - session.lastActivity;
    const timeoutMs = timeoutMinutes * 60 * 1000;

    if (elapsed > timeoutMs) {
      // Session expired
      cleanupSession();
      return null;
    }

    return session;
  } catch {
    cleanupSession();
    return null;
  }
}

export function shouldKeepSession(
  session: Session,
  newTaskType: TaskType,
  timeoutMinutes: number
): boolean {
  const now = Date.now();
  const elapsed = now - session.lastActivity;
  const timeoutMs = timeoutMinutes * 60 * 1000;

  // Expired
  if (elapsed > timeoutMs) return false;

  // Drastic change in task type
  if (isDrasticChange(session.taskType, newTaskType)) return false;

  return true;
}

export function createSession(
  tool: 'claude' | 'codex',
  model: string,
  taskType: TaskType
): Session {
  const session: Session = {
    id: crypto.randomUUID(),
    tool,
    model,
    taskType,
    lastActivity: Date.now(),
    createdAt: Date.now(),
    promptCount: 1,
  };

  saveSession(session);
  return session;
}

export function updateSession(
  session: Session,
  taskType?: TaskType
): Session {
  const updated: Session = {
    ...session,
    lastActivity: Date.now(),
    promptCount: session.promptCount + 1,
  };
  if (taskType) {
    updated.taskType = taskType;
  }
  saveSession(updated);
  return updated;
}

function saveSession(session: Session): void {
  const dir = getSessionsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const filePath = getSessionFilePath();
  fs.writeFileSync(filePath, JSON.stringify(session, null, 2), 'utf-8');
}

export function cleanupSession(): void {
  const filePath = getSessionFilePath();
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
}

export function cleanupExpiredSessions(timeoutMinutes: number): void {
  const dir = getSessionsDir();
  if (!fs.existsSync(dir)) return;

  const files = fs.readdirSync(dir);
  const now = Date.now();
  const timeoutMs = timeoutMinutes * 60 * 1000;

  for (const file of files) {
    const filePath = path.join(dir, file);
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const session: Session = JSON.parse(raw);
      if (now - session.lastActivity > timeoutMs) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Remove corrupted session files
      try { fs.unlinkSync(filePath); } catch { /* ignore */ }
    }
  }
}
