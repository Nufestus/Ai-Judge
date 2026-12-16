import express from "express";
import { createRun, getRun } from "./controller.js";

export const runRouter = express.Router();

runRouter.post("/", createRun);
runRouter.get("/:id", getRun);

export default runRouter;
