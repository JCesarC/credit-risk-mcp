import { createMcpHandler } from '@modelcontextprotocol/server';
import { createServer } from './server.js';

export const mcpHandler = createMcpHandler(() => createServer());