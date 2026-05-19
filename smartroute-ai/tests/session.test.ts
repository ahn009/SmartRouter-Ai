import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import {
  getActiveSession,
  shouldKeepSession,
  createSession,
  updateSession,
  cleanupSession,
  Session,
} from '../src/session';

// Use a temp directory for tests
const TEST_DIR = path.join(os.tmpdir(), 'smartroute-test-sessions');

// We need to mock getSessionsDir to use temp dir
// For this test, we'll work with the session functions directly

describe('Session Manager', () => {
  beforeEach(() => {
    // Clean up any existing sessions
    cleanupSession();
  });

  afterEach(() => {
    cleanupSession();
  });

  describe('createSession', () => {
    it('creates a new session', () => {
      const session = createSession('claude', 'claude-sonnet-4-6', 'debugging');
      expect(session.id).toBeDefined();
      expect(session.tool).toBe('claude');
      expect(session.model).toBe('claude-sonnet-4-6');
      expect(session.taskType).toBe('debugging');
      expect(session.promptCount).toBe(1);
      expect(session.lastActivity).toBeLessThanOrEqual(Date.now());
    });
  });

  describe('getActiveSession', () => {
    it('returns null when no session exists', () => {
      cleanupSession();
      const session = getActiveSession(5);
      expect(session).toBeNull();
    });

    it('returns active session within timeout', () => {
      createSession('claude', 'claude-sonnet-4-6', 'debugging');
      const session = getActiveSession(5);
      expect(session).not.toBeNull();
      expect(session!.tool).toBe('claude');
    });

    it('returns null for expired session', () => {
      const session = createSession('claude', 'claude-sonnet-4-6', 'debugging');
      // Manually expire it by modifying the file
      const sessionsDir = path.join(os.homedir(), '.smartroute', 'sessions');
      const filePath = path.join(sessionsDir, 'current.json');
      if (fs.existsSync(filePath)) {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        data.lastActivity = Date.now() - 10 * 60 * 1000; // 10 minutes ago
        fs.writeFileSync(filePath, JSON.stringify(data));
      }
      const result = getActiveSession(5); // 5 min timeout
      expect(result).toBeNull();
    });
  });

  describe('shouldKeepSession', () => {
    it('keeps session for same task type', () => {
      const session: Session = {
        id: 'test-id',
        tool: 'claude',
        model: 'claude-sonnet-4-6',
        taskType: 'debugging',
        lastActivity: Date.now(),
        createdAt: Date.now(),
        promptCount: 1,
      };
      expect(shouldKeepSession(session, 'debugging', 5)).toBe(true);
    });

    it('keeps session for similar task type', () => {
      const session: Session = {
        id: 'test-id',
        tool: 'claude',
        model: 'claude-sonnet-4-6',
        taskType: 'debugging',
        lastActivity: Date.now(),
        createdAt: Date.now(),
        promptCount: 1,
      };
      // code_review is not a drastic change from debugging
      expect(shouldKeepSession(session, 'code_review', 5)).toBe(true);
    });

    it('breaks session for drastic task change', () => {
      const session: Session = {
        id: 'test-id',
        tool: 'claude',
        model: 'claude-sonnet-4-6',
        taskType: 'debugging',
        lastActivity: Date.now(),
        createdAt: Date.now(),
        promptCount: 1,
      };
      // documentation is a drastic change from debugging
      expect(shouldKeepSession(session, 'documentation', 5)).toBe(false);
    });

    it('breaks session when expired', () => {
      const session: Session = {
        id: 'test-id',
        tool: 'claude',
        model: 'claude-sonnet-4-6',
        taskType: 'debugging',
        lastActivity: Date.now() - 10 * 60 * 1000, // 10 min ago
        createdAt: Date.now() - 15 * 60 * 1000,
        promptCount: 5,
      };
      expect(shouldKeepSession(session, 'debugging', 5)).toBe(false);
    });
  });

  describe('updateSession', () => {
    it('updates session activity and prompt count', () => {
      const session = createSession('claude', 'claude-sonnet-4-6', 'debugging');
      const updated = updateSession(session);
      expect(updated.promptCount).toBe(2);
      expect(updated.lastActivity).toBeGreaterThanOrEqual(session.lastActivity);
    });

    it('updates task type if provided', () => {
      const session = createSession('claude', 'claude-sonnet-4-6', 'debugging');
      const updated = updateSession(session, 'code_review');
      expect(updated.taskType).toBe('code_review');
    });
  });
});
