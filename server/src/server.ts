import { Router } from "express";

export const serverRouter = Router();

serverRouter.get("/", (_req, res) => {
    res.json({ message: "PrompTrial server is running." });
});
