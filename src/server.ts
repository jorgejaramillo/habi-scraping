import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerHabiScrapingTools } from "./mcp/tools.js";

const server = new McpServer({
  name: "habi-scraping",
  version: "1.0.0",
});

registerHabiScrapingTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
