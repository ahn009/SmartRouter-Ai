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
exports.getActiveSession = getActiveSession;
exports.shouldKeepSession = shouldKeepSession;
exports.createSession = createSession;
exports.updateSession = updateSession;
exports.cleanupSession = cleanupSession;
exports.cleanupExpiredSessions = cleanupExpiredSessions;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const crypto = __importStar(require("crypto"));
const config_1 = require("../config");
const DRASTIC_CHANGE_MAP = {
    debugging: ['documentation', 'explanation'],
    code_generation: ['documentation', 'code_review'],
    refactoring: ['documentation', 'quick_answer', 'explanation'],
    explanation: ['debugging', 'refactoring', 'code_generation'],
    test_writing: ['documentation', 'explanation'],
    documentation: ['debugging', 'refactoring', 'code_generation'],
    code_review: ['documentation', 'quick_answer'],
    quick_answer: ['refactoring', 'code_generation'],
};
function getSessionFilePath() {
    return path.join((0, config_1.getSessionsDir)(), 'current.json');
}
function isDrasticChange(oldType, newType) {
    if (oldType === newType)
        return false;
    const drasticTargets = DRASTIC_CHANGE_MAP[oldType] || [];
    return drasticTargets.includes(newType);
}
function getActiveSession(timeoutMinutes) {
    const filePath = getSessionFilePath();
    if (!fs.existsSync(filePath))
        return null;
    try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const session = JSON.parse(raw);
        const now = Date.now();
        const elapsed = now - session.lastActivity;
        const timeoutMs = timeoutMinutes * 60 * 1000;
        if (elapsed > timeoutMs) {
            // Session expired
            cleanupSession();
            return null;
        }
        return session;
    }
    catch {
        cleanupSession();
        return null;
    }
}
function shouldKeepSession(session, newTaskType, timeoutMinutes) {
    const now = Date.now();
    const elapsed = now - session.lastActivity;
    const timeoutMs = timeoutMinutes * 60 * 1000;
    // Expired
    if (elapsed > timeoutMs)
        return false;
    // Drastic change in task type
    if (isDrasticChange(session.taskType, newTaskType))
        return false;
    return true;
}
function createSession(tool, model, taskType) {
    const session = {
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
function updateSession(session, taskType) {
    const updated = {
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
function saveSession(session) {
    const dir = (0, config_1.getSessionsDir)();
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    const filePath = getSessionFilePath();
    fs.writeFileSync(filePath, JSON.stringify(session, null, 2), 'utf-8');
}
function cleanupSession() {
    const filePath = getSessionFilePath();
    if (fs.existsSync(filePath)) {
        try {
            fs.unlinkSync(filePath);
        }
        catch {
            // ignore
        }
    }
}
function cleanupExpiredSessions(timeoutMinutes) {
    const dir = (0, config_1.getSessionsDir)();
    if (!fs.existsSync(dir))
        return;
    const files = fs.readdirSync(dir);
    const now = Date.now();
    const timeoutMs = timeoutMinutes * 60 * 1000;
    for (const file of files) {
        const filePath = path.join(dir, file);
        try {
            const raw = fs.readFileSync(filePath, 'utf-8');
            const session = JSON.parse(raw);
            if (now - session.lastActivity > timeoutMs) {
                fs.unlinkSync(filePath);
            }
        }
        catch {
            // Remove corrupted session files
            try {
                fs.unlinkSync(filePath);
            }
            catch { /* ignore */ }
        }
    }
}
//# sourceMappingURL=index.js.map