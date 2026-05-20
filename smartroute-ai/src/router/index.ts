import { ClassificationResult, TaskType } from '../classifier';
import { SmartRouteConfig } from '../config/defaults';
import { ROUTING_TABLE, getComplexityBand, RouteTarget } from './routing-table';
import { getProviderHealth } from '../providers/health';

export { RouteTarget } from './routing-table';

export interface RoutingDecision {
  tool: string;
  model: string;
  reason: string;
}

export interface RoutingOptions {
  preferTool?: string;
  forceModel?: string;
  budget?: 'fast' | 'balanced' | 'quality';
}

export function route(
  classification: ClassificationResult,
  prompt: string,
  config: SmartRouteConfig,
  options: RoutingOptions = {}
): RoutingDecision {
  // 1. Check if user forced a specific model
  if (options.forceModel) {
    const tool = resolveToolForModel(options.forceModel, config);
    return {
      tool,
      model: options.forceModel,
      reason: `User forced model: ${options.forceModel}`,
    };
  }

  // 2. Check if user forced a specific tool
  if (options.preferTool) {
    const toolConfig = config.tools[options.preferTool];
    const health = getProviderHealth(options.preferTool);
    const healthyEnough = !health || health.score >= 25;
    if (toolConfig && toolConfig.enabled && healthyEnough) {
      const model = selectModelForBudget(options.preferTool, classification, config, options.budget);
      return {
        tool: options.preferTool,
        model,
        reason: `User preferred tool: ${options.preferTool}`,
      };
    }
  }

  // 3. Check config overrides (pattern matching)
  for (const override of config.overrides) {
    if (prompt.toLowerCase().includes(override.pattern.toLowerCase())) {
      return {
        tool: override.tool,
        model: override.model,
        reason: `Config override matched pattern: "${override.pattern}"`,
      };
    }
  }

  // 4. Apply budget strategy
  if (options.budget && options.budget !== 'balanced') {
    return applyBudgetStrategy(options.budget, classification, config);
  }

  // 5. Use routing table (balanced strategy)
  const band = getComplexityBand(classification.complexity);
  const target = ROUTING_TABLE[classification.taskType]?.[band];

  if (!target) {
    // Fallback to default
    return {
      tool: config.routing.default_tool,
      model: config.tools[config.routing.default_tool].default_model,
      reason: `Default routing (no table match for ${classification.taskType}/${band})`,
    };
  }

  // Verify the target tool is enabled and healthy
  const targetHealth = getProviderHealth(target.tool);
  const targetHealthy = !targetHealth || targetHealth.score >= 25;
  if (!config.tools[target.tool].enabled || !targetHealthy) {
    const altTool = target.tool === 'claude' ? 'codex' : 'claude';
    if (config.tools[altTool].enabled) {
      return {
        tool: altTool,
        model: config.tools[altTool].default_model,
        reason: `Fallback: ${target.tool} disabled, using ${altTool}`,
      };
    }
  }

  return {
    tool: target.tool,
    model: target.model,
    reason: `Routing table: ${classification.taskType} + complexity ${classification.complexity} (${band})`,
  };
}

function resolveToolForModel(model: string, config: SmartRouteConfig): string {
  if (config.tools.claude?.models.includes(model)) return 'claude';
  if (config.tools.codex?.models.includes(model)) return 'codex';
  if (config.tools.gemini?.models.includes(model)) return 'gemini';
  if (config.tools.jules?.models.includes(model)) return 'jules';
  // Guess by prefix
  if (model.startsWith('claude')) return 'claude';
  if (model.startsWith('gpt') || model.startsWith('o4') || model.startsWith('codex')) return 'codex';
  if (model.startsWith('gemini')) return 'gemini';
  if (model.startsWith('jules')) return 'jules';
  return config.routing.default_tool;
}

function selectModelForBudget(
  tool: string,
  classification: ClassificationResult,
  config: SmartRouteConfig,
  budget?: 'fast' | 'balanced' | 'quality'
): string {
  const models = config.tools[tool].models;
  if (!models.length) return config.tools[tool].default_model;

  if (budget === 'fast') {
    // Pick the cheapest/fastest model
    return models[0]; // First model is typically cheapest
  }
  if (budget === 'quality') {
    // Pick the best model
    return models[models.length - 1]; // Last model is typically best
  }

  // Balanced: use the routing table result
  const band = getComplexityBand(classification.complexity);
  const target = ROUTING_TABLE[classification.taskType]?.[band];
  if (target && target.tool === tool) return target.model;
  return config.tools[tool].default_model;
}

function applyBudgetStrategy(
  budget: 'fast' | 'quality',
  classification: ClassificationResult,
  config: SmartRouteConfig
): RoutingDecision {
  const defaultTool = config.routing.default_tool;

  if (budget === 'fast') {
    // Always use fastest/cheapest
    if (config.tools.claude.enabled) {
      return {
        tool: 'claude',
        model: 'claude-haiku-4-5',
        reason: 'Budget: fast -- using cheapest model (haiku)',
      };
    }
    return {
      tool: 'codex',
      model: 'gpt-4o',
      reason: 'Budget: fast -- using cheapest model (gpt-4o)',
    };
  }

  // quality: always use best
  if (config.tools.claude.enabled) {
    return {
      tool: 'claude',
      model: 'claude-opus-4-5',
      reason: 'Budget: quality -- using best model (opus)',
    };
  }
  return {
    tool: 'codex',
    model: 'gpt-4.1',
    reason: 'Budget: quality -- using best model (gpt-4.1)',
  };
}
