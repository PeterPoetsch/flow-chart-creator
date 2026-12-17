// Entry file for hosting panels that start a single script (e.g. Hostinger "Node.js web app").
// Requires `npm run build` first; starts the NestJS server, which also serves the built UI.
import('./backend/dist/main.js').catch((error) => {
  console.error(error);
  process.exit(1);
});
