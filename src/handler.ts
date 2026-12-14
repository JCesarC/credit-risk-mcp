import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from './mcp-server.js';

export const mcpHandler = createMcpHandler(() => createServer());