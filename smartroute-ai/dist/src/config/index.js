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
exports.DEFAULT_CONFIG = void 0;
exports.getDataDir = getDataDir;
exports.getConfigPath = getConfigPath;
exports.getSessionsDir = getSessionsDir;
exports.getDbPath = getDbPath;
exports.loadConfig = loadConfig;
exports.resetConfigCache = resetConfigCache;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const yaml_1 = __importDefault(require("yaml"));
const defaults_1 = require("./defaults");
function getDataDir() {
    return path.join(os.homedir(), '.smartroute');
}
function getConfigPath() {
    return path.join(getDataDir(), 'config.yaml');
}
function getSessionsDir() {
    return path.join(getDataDir(), 'sessions');
}
function getDbPath() {
    return path.join(getDataDir(), 'analytics.db');
}
function deepMerge(target, source) {
    const result = { ...target };
    for (const key of Object.keys(source)) {
        const sourceVal = source[key];
        const targetVal = target[key];
        if (sourceVal &&
            typeof sourceVal === 'object' &&
            !Array.isArray(sourceVal) &&
            targetVal &&
            typeof targetVal === 'object' &&
            !Array.isArray(targetVal)) {
            result[key] = deepMerge(targetVal, sourceVal);
        }
        else if (sourceVal !== undefined) {
            result[key] = sourceVal;
        }
    }
    return result;
}
function ensureDataDir() {
    const dataDir = getDataDir();
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }
    const sessionsDir = getSessionsDir();
    if (!fs.existsSync(sessionsDir)) {
        fs.mkdirSync(sessionsDir, { recursive: true });
    }
}
function writeDefaultConfig() {
    const configPath = getConfigPath();
    const yamlStr = yaml_1.default.stringify(defaults_1.DEFAULT_CONFIG);
    fs.writeFileSync(configPath, yamlStr, 'utf-8');
}
function validateConfig(config) {
    if (typeof config !== 'object' || config === null)
        return false;
    if (config.tools) {
        if (typeof config.tools !== 'object')
            return false;
        for (const tool of ['claude', 'codex']) {
            if (config.tools[tool]) {
                const t = config.tools[tool];
                if (t.enabled !== undefined && typeof t.enabled !== 'boolean')
                    return false;
                if (t.binary !== undefined && typeof t.binary !== 'string')
                    return false;
                if (t.models !== undefined && !Array.isArray(t.models))
                    return false;
                if (t.default_model !== undefined && typeof t.default_model !== 'string')
                    return false;
            }
        }
    }
    if (config.routing) {
        if (typeof config.routing !== 'object')
            return false;
        if (config.routing.default_tool && !['claude', 'codex'].includes(config.routing.default_tool)) {
            return false;
        }
        if (config.routing.strategy && !['fast', 'balanced', 'quality'].includes(config.routing.strategy)) {
            return false;
        }
    }
    return true;
}
let cachedConfig = null;
function loadConfig(forceReload = false) {
    if (cachedConfig && !forceReload)
        return cachedConfig;
    ensureDataDir();
    const configPath = getConfigPath();
    if (!fs.existsSync(configPath)) {
        writeDefaultConfig();
        cachedConfig = { ...defaults_1.DEFAULT_CONFIG };
        return cachedConfig;
    }
    try {
        const raw = fs.readFileSync(configPath, 'utf-8');
        const parsed = yaml_1.default.parse(raw);
        if (!validateConfig(parsed)) {
            console.warn('[smartroute] Invalid config file, using defaults');
            cachedConfig = { ...defaults_1.DEFAULT_CONFIG };
            return cachedConfig;
        }
        cachedConfig = deepMerge(defaults_1.DEFAULT_CONFIG, parsed);
        return cachedConfig;
    }
    catch {
        console.warn('[smartroute] Failed to parse config file, using defaults');
        cachedConfig = { ...defaults_1.DEFAULT_CONFIG };
        return cachedConfig;
    }
}
function resetConfigCache() {
    cachedConfig = null;
}
var defaults_2 = require("./defaults");
Object.defineProperty(exports, "DEFAULT_CONFIG", { enumerable: true, get: function () { return defaults_2.DEFAULT_CONFIG; } });
//# sourceMappingURL=index.js.map