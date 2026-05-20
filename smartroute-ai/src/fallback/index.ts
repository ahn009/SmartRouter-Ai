import { RoutingDecision } from '../router';
import { SmartRouteConfig } from '../config/defaults';
import { execute, ExecutionResult } from '../executor';
import { updateProviderHealth, scoreFromResult } from '../providers/health';

interface FailureRecord {
  tool: string;
  timestamp: number;
}

// In-memory failure tracking
const failureHistory: FailureRecord[] = [];
let rateLimitedTool: { tool: string; until: number } | null = null;

const FAILURE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_FAILURES = 3;
const RATE_LIMIT_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes
const EXECUTION_TIMEOUT_MS = 120 * 1000; // 120 seconds

function recordFailure(tool: string): void {
  failureHistory.push({ tool, timestamp: Date.now() });
  // Prune old entries
  const cutoff = Date.now() - FAILURE_WINDOW_MS;
  while (failureHistory.length > 0 && failureHistory[0].timestamp < cutoff) {
    failureHistory.shift();
  }
}

function getRecentFailureCount(tool: string): number {
  const cutoff = Date.now() - FAILURE_WINDOW_MS;
  return failureHistory.filter((f) => f.tool === tool && f.timestamp >= cutoff).length;
}

function isToolAvailable(tool: string): boolean {
  // Check rate limit cooldown
  if (rateLimitedTool && rateLimitedTool.tool === tool && Date.now() < rateLimitedTool.until) {
    return false;
  }

  // Check failure count
  if (getRecentFailureCount(tool) >= MAX_FAILURES) {
    return false;
  }

  return true;
}

export function shouldSkipTool(tool: string): boolean {
  return !isToolAvailable(tool);
}

function getFallbackDecision(
  originalDecision: RoutingDecision,
  config: SmartRouteConfig
): RoutingDecision | null {
  const fallbackOrder = ['codex', 'claude', 'gemini', 'jules'];
  const altTool = fallbackOrder.find((t) => t !== originalDecision.tool && config.tools[t]?.enabled && isToolAvailable(t));

  if (!altTool) return null;

  return {
    tool: altTool,
    model: config.tools[altTool].default_model,
    reason: `Fallback from ${originalDecision.tool} to ${altTool}`,
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Execution timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (result) => { clearTimeout(timer); resolve(result); },
      (err) => { clearTimeout(timer); reject(err); }
    );
  });
}

export async function executeWithFallback(
  prompt: string,
  decision: RoutingDecision,
  config: SmartRouteConfig
): Promise<ExecutionResult & { fallbackUsed: boolean; finalDecision: RoutingDecision }> {
  // Check if primary tool is available
  let currentDecision = decision;
  if (!isToolAvailable(decision.tool)) {
    const fallback = getFallbackDecision(decision, config);
    if (fallback) {
      currentDecision = fallback;
    }
    // If no fallback available, try anyway
  }

  try {
    const result = await withTimeout(
      execute(prompt, currentDecision, config),
      EXECUTION_TIMEOUT_MS
    );

    if (result.success) {
      updateProviderHealth({ provider: currentDecision.tool, healthy: true, score: 100, checkedAt: Date.now() });
      return { ...result, fallbackUsed: currentDecision !== decision, finalDecision: currentDecision };
    }

    // Handle rate limiting
    if (result.rateLimited) {
      rateLimitedTool = {
        tool: currentDecision.tool,
        until: Date.now() + RATE_LIMIT_COOLDOWN_MS,
      };
    }

    // Record failure
    recordFailure(currentDecision.tool);
    updateProviderHealth({
      provider: currentDecision.tool,
      healthy: false,
      score: scoreFromResult(false, result.rateLimited, result.error),
      message: result.error,
      checkedAt: Date.now(),
    });

    // Try fallback if primary failed
    if (currentDecision === decision) {
      const fallback = getFallbackDecision(decision, config);
      if (fallback) {
        try {
          const fallbackResult = await withTimeout(
            execute(prompt, fallback, config),
            EXECUTION_TIMEOUT_MS
          );

          if (fallbackResult.success) {
            updateProviderHealth({ provider: fallback.tool, healthy: true, score: 100, checkedAt: Date.now() });
            return { ...fallbackResult, fallbackUsed: true, finalDecision: fallback };
          }

          recordFailure(fallback.tool);
          return {
            ...fallbackResult,
            fallbackUsed: true,
            finalDecision: fallback,
            error: `Both tools failed. Primary (${decision.tool}): ${result.error}. Fallback (${fallback.tool}): ${fallbackResult.error}`,
          };
        } catch (fallbackErr: any) {
          recordFailure(fallback.tool);
          return {
            success: false,
            executionTimeMs: 0,
            output: '',
            error: `Both tools failed. Primary (${decision.tool}): ${result.error}. Fallback (${fallback.tool}): ${fallbackErr.message}`,
            fallbackUsed: true,
            finalDecision: fallback,
          };
        }
      }
    }

    return { ...result, fallbackUsed: currentDecision !== decision, finalDecision: currentDecision };
  } catch (err: any) {
    recordFailure(currentDecision.tool);

    // Try fallback on timeout/error
    if (currentDecision === decision) {
      const fallback = getFallbackDecision(decision, config);
      if (fallback) {
        try {
          const fallbackResult = await withTimeout(
            execute(prompt, fallback, config),
            EXECUTION_TIMEOUT_MS
          );
          return { ...fallbackResult, fallbackUsed: true, finalDecision: fallback };
        } catch (fallbackErr: any) {
          recordFailure(fallback.tool);
          return {
            success: false,
            executionTimeMs: 0,
            output: '',
            error: `Both tools failed. Primary: ${err.message}. Fallback: ${fallbackErr.message}`,
            fallbackUsed: true,
            finalDecision: fallback,
          };
        }
      }
    }

    return {
      success: false,
      executionTimeMs: 0,
      output: '',
      error: err.message,
      fallbackUsed: currentDecision !== decision,
      finalDecision: currentDecision,
    };
  }
}

// For testing: reset state
export function resetFallbackState(): void {
  failureHistory.length = 0;
  rateLimitedTool = null;
}
