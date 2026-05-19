import { RoutingDecision } from '../router';
import { SmartRouteConfig } from '../config/defaults';
import { runClaude, ExecutionResult } from './claude';
import { runCodex } from './codex';

export { ExecutionResult } from './claude';

export async function execute(
  prompt: string,
  decision: RoutingDecision,
  config: SmartRouteConfig
): Promise<ExecutionResult> {
  const binary = config.tools[decision.tool].binary;

  if (decision.tool === 'claude') {
    return runClaude(prompt, decision.model, binary);
  } else {
    return runCodex(prompt, decision.model, binary);
  }
}
