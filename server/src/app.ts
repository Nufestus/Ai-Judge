import cors from "cors";
import express from "express";
import type { ErrorRequestHandler } from "express";
import { config } from "./config.js";
import { serverRouter } from "./server.js";
import { runRouter } from "./modules/routes.js";

export function createApp() {
    const app = express();

    app.disable("x-powered-by");
    app.use(cors({ origin: config.clientOrigin }));
    app.use(express.json({ limit: "100kb" }));
    app.use(serverRouter);
    app.use("/api/runs", runRouter);

    app.get("/api/health", (_req, res) => {
        res.json({ status: "ok", service: "promptrial-api" });
    });

    app.use((_req, res) => {
        res.status(404).json({
            error: { code: "not_found", message: "Route not found." },
        });
    });

    const handleError: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
        const errorType =
            typeof error === "object" && error !== null && "type" in error
                ? error.type
                : undefined;

        if (errorType === "entity.parse.failed") {
            res.status(400).json({
                error: { code: "invalid_input", message: "Request body must contain valid JSON." },
            });
            return;
        }

        if (errorType === "entity.too.large") {
            res.status(413).json({
                error: { code: "payload_too_large", message: "JSON body exceeds the 100 KB limit." },
            });
            return;
        }

        // Keep exception details and provider credentials out of API responses.
        res.status(500).json({
            error: { code: "internal_error", message: "An unexpected server error occurred." },
        });
    };

    app.use(handleError);
    return app;
}

export const app = createApp();
