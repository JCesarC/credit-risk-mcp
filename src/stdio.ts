import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { createServer } from "./mcp-server.js";

await createServer().connect(new StdioServerTransport());
console.error('credit-risk-mcp running on stdio');
