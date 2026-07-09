#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  type CallToolRequest,
} from '@modelcontextprotocol/sdk/types.js';

const API_BASE = process.env.DESIGNBRIDGE_API_URL ?? 'http://localhost:3001/v1';
const TOKEN = process.env.DESIGNBRIDGE_TOKEN ?? '';

async function apiFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {},
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json() as T;
}

const TOOLS = [
  {
    name: 'get_design_tokens',
    description: 'Get all design tokens (colors, typography, spacing) for a project.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        projectId: { type: 'string', description: 'DesignBridge project ID' },
        category: { type: 'string', enum: ['colors', 'typography', 'spacing', 'all'] },
      },
      required: ['projectId'],
    },
  },
  {
    name: 'get_component_spec',
    description: 'Get the specification for a specific component.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        projectId: { type: 'string' },
        componentName: { type: 'string', description: 'Component name (e.g. "Button/Primary")' },
      },
      required: ['projectId', 'componentName'],
    },
  },
  {
    name: 'search_components',
    description: 'Search for components by name or keyword.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        projectId: { type: 'string' },
        query: { type: 'string', description: 'Search term' },
      },
      required: ['projectId', 'query'],
    },
  },
  {
    name: 'check_design_compliance',
    description: 'Check code values against the design system tokens.',
    inputSchema: {
      type: 'object' as const,
      properties: {
        projectId: { type: 'string' },
        codeColors: { type: 'array', items: { type: 'string' }, description: 'Hex colors used in code' },
        codeSpacing: { type: 'array', items: { type: 'number' }, description: 'Spacing values used in code' },
      },
      required: ['projectId'],
    },
  },
];

const server = new Server(
  { name: 'designbridge-mcp', version: '0.1.0' },
  { capabilities: { tools: {} } },
);


server.setRequestHandler(CallToolRequestSchema, async (request: CallToolRequest) => {
  const { name, arguments: args } = request.params;
  const projectId = (args as { projectId?: string })?.projectId;
  if (!projectId) return { content: [{ type: 'text', text: 'Error: projectId is required' }], isError: true };

  try {
    const snap = await apiFetch<{
      version: number;
      designJson: {
        colors?: { name: string; hex: string; usageCount: number; category: string }[];
        typography?: { scale: { name: string; fontFamily: string; fontSize: number; fontWeight: number; lineHeight: number }[] };
        spacing?: { scale: number[] };
        components?: { name: string; variants: object[]; usedTokens: object; estimatedProps: string[] }[];
      };
      designMd: string;
      tokenCount: number;
    }>(`/projects/${projectId}/snapshots/latest`);

    const doc = snap.designJson;

    switch (name) {
      case 'get_design_tokens': {
        const category = (args as { category?: string })?.category ?? 'all';
        const result: Record<string, unknown> = {};
        if (category === 'all' || category === 'colors') result.colors = doc.colors;
        if (category === 'all' || category === 'typography') result.typography = doc.typography;
        if (category === 'all' || category === 'spacing') result.spacing = doc.spacing;
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      }
      case 'get_component_spec': {
        const compName = (args as { componentName: string }).componentName.toLowerCase();
        const comp = (doc.components ?? []).find((c) => c.name.toLowerCase().includes(compName));
        if (!comp) return { content: [{ type: 'text', text: `Component "${compName}" not found.` }], isError: true };
        return { content: [{ type: 'text', text: JSON.stringify(comp, null, 2) }] };
      }
      case 'search_components': {
        const query = (args as { query: string }).query.toLowerCase();
        const matches = (doc.components ?? []).filter((c) => c.name.toLowerCase().includes(query));
        return { content: [{ type: 'text', text: JSON.stringify(matches, null, 2) }] };
      }
      case 'check_design_compliance': {
        const codeColors = ((args as { codeColors?: string[] }).codeColors ?? []).map((c) => c.toLowerCase());
        const codeSpacing = (args as { codeSpacing?: number[] }).codeSpacing ?? [];
        const designColors = new Set((doc.colors ?? []).map((c) => c.hex.toLowerCase()));
        const designSpacing = new Set(doc.spacing?.scale ?? []);

        const violations: string[] = [];
        for (const c of codeColors) {
          if (!designColors.has(c)) violations.push(`Color ${c} not in design system.`);
        }
        for (const s of codeSpacing) {
          if (!designSpacing.has(s)) violations.push(`Spacing ${s}px not in design scale.`);
        }

        if (violations.length === 0) {
          return { content: [{ type: 'text', text: '✅ All values comply with the design system.' }] };
        }
        return { content: [{ type: 'text', text: `⚠️ Violations:\n${violations.join('\n')}` }], isError: true };
      }
      default:
        return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true };
    }
  } catch (err) {
    return { content: [{ type: 'text', text: `Error: ${err instanceof Error ? err.message : 'API error'}` }], isError: true };
  }
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('DesignBridge MCP server running on stdio');
}

main().catch((err) => {
  console.error('MCP server fatal:', err);
  process.exit(1);
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
