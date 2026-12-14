import { mcpHandler } from "../handler.js";

export default {
  fetch(request: Request) {
    return mcpHandler.fetch(request);
  }
};