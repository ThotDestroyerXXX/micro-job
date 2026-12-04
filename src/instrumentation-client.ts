// Runs before React starts. React Scan highlights re-renders while developing
// and is left out of production builds entirely.
if (process.env.NODE_ENV === "development") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { scan } = require("react-scan") as typeof import("react-scan");
  scan({ enabled: true });
}
