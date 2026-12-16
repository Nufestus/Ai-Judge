import { app } from "./app.js";
import { config } from "./config.js";

const server = app.listen(config.port, config.host, () => {
    console.log(`PrompTrial API listening on http://${config.host}:${config.port}`);
});

server.on("error", (error: NodeJS.ErrnoException) => {
    console.error(`Unable to start API (${error.code ?? "unknown_error"}). Check HOST and PORT.`);
    process.exitCode = 1;
});

function shutdown(): void {
    server.close((error) => {
        if (error) {
            process.exitCode = 1;
        }
    });

    setTimeout(() => process.exit(1), 10_000).unref();
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
