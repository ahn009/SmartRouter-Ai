"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.shouldSkipTool = shouldSkipTool;
exports.executeWithFallback = executeWithFallback;
exports.resetFallbackState = resetFallbackState;
const executor_1 = require("../executor");
// In-memory failure tracking
const failureHistory = [];
let rateLimitedTool = null;
const FAILURE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_FAILURES = 3;
const RATE_LIMIT_COOLDOWN_MS = 15 * 60 * 1000; // 15 minutes
const EXECUTION_TIMEOUT_MS = 120 * 1000; // 120 seconds
function recordFailure(tool) {
    failureHistory.push({ tool, timestamp: Date.now() });
    // Prune old entries
    const cutoff = Date.now() - FAILURE_WINDOW_MS;
    while (failureHistory.length > 0 && failureHistory[0].timestamp < cutoff) {
        failureHistory.shift();
    }
}
function getRecentFailureCount(tool) {
    const cutoff = Date.now() - FAILURE_WINDOW_MS;
    return failureHistory.filter((f) => f.tool === tool && f.timestamp >= cutoff).length;
}
function isToolAvailable(tool) {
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
function shouldSkipTool(tool) {
    return !isToolAvailable(tool);
}
function getFallbackDecision(originalDecision, config) {
    const altTool = originalDecision.tool === 'claude' ? 'codex' : 'claude';
    if (!config.tools[altTool].enabled)
        return null;
    if (!isToolAvailable(altTool))
        return null;
    return {
        tool: altTool,
        model: config.tools[altTool].default_model,
        reason: `Fallback from ${originalDecision.tool} to ${altTool}`,
    };
}
function withTimeout(promise, timeoutMs) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            reject(new Error(`Execution timed out after ${timeoutMs}ms`));
        }, timeoutMs);
        promise.then((result) => { clearTimeout(timer); resolve(result); }, (err) => { clearTimeout(timer); reject(err); });
    });
}
async function executeWithFallback(prompt, decision, config) {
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
        const result = await withTimeout((0, executor_1.execute)(prompt, currentDecision, config), EXECUTION_TIMEOUT_MS);
        if (result.success) {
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
        // Try fallback if primary failed
        if (currentDecision === decision) {
            const fallback = getFallbackDecision(decision, config);
            if (fallback) {
                try {
                    const fallbackResult = await withTimeout((0, executor_1.execute)(prompt, fallback, config), EXECUTION_TIMEOUT_MS);
                    if (fallbackResult.success) {
                        return { ...fallbackResult, fallbackUsed: true, finalDecision: fallback };
                    }
                    recordFailure(fallback.tool);
                    return {
                        ...fallbackResult,
                        fallbackUsed: true,
                        finalDecision: fallback,
                        error: `Both tools failed. Primary (${decision.tool}): ${result.error}. Fallback (${fallback.tool}): ${fallbackResult.error}`,
                    };
                }
                catch (fallbackErr) {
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
    }
    catch (err) {
        recordFailure(currentDecision.tool);
        // Try fallback on timeout/error
        if (currentDecision === decision) {
            const fallback = getFallbackDecision(decision, config);
            if (fallback) {
                try {
                    const fallbackResult = await withTimeout((0, executor_1.execute)(prompt, fallback, config), EXECUTION_TIMEOUT_MS);
                    return { ...fallbackResult, fallbackUsed: true, finalDecision: fallback };
                }
                catch (fallbackErr) {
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
function resetFallbackState() {
    failureHistory.length = 0;
    rateLimitedTool = null;
}
//# sourceMappingURL=index.js.map