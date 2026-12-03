import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 3000;
const { app } = createApp();

app.listen(PORT, () => {
  console.log(`india-disaster-alerts-api listening on http://localhost:${PORT}`);
});
