import { RoutingDecision } from '../router';
import { SmartRouteConfig } from '../config/defaults';
import { providerRegistry } from '../providers';
import { ExecutionResult } from '../providers/types';

export { ExecutionResult } from '../providers/types';

export async function execute(
  prompt: string,
  decision: RoutingDecision,
  config: SmartRouteConfig
): Promise<ExecutionResult> {
  const toolConfig = (config.tools as any)[decision.tool];
  const binary = toolConfig?.binary || decision.tool;
  const adapter = (providerRegistry as any)[decision.tool];
  if (!adapter) {
    return {
      success: false,
      executionTimeMs: 0,
      output: '',
      error: `No provider adapter found for tool: ${decision.tool}`,
    };
  }
  return adapter.execute(prompt, decision.model, binary);
}
