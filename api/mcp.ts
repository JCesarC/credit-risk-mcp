// Vercel Function: https://credit-risk-mcp.vercel.app/api/mcp
// Must live in the root `api/` folder. `npm run build` runs first (vercel.json),
// so we import the compiled handler from dist/.
import { mcpHandler } from '../dist/handler.js';

export default {
  fetch(request: Request) {
    return mcpHandler.fetch(request);
  }
};
