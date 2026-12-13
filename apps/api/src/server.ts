import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createVendorClient } from "./vendorClient.js";

const config = loadConfig();
const app = createApp({
  quoteClient: createVendorClient(config.vendor),
  webOrigin: config.webOrigin,
});

app.listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
