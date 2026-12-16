import type { Request, Response } from "express";
import * as zodd from "./types.js";
import { runService } from "./service.js";

export function createRun(req: Request, res: Response) {
    const validateData = zodd.createRunSchema.safeParse({ body: req.body });

    if (!validateData.success) {
        const fields = validateData.error.issues
            .map((issue) => issue.path[1])
            .filter((field) => typeof field === "string");

        return res.status(400).json({
            error: {
                code: "invalid_input",
                message: "task, prompt_a, and prompt_b must be nonempty strings.",
                fields: fields.length ? fields : ["task", "prompt_a", "prompt_b"],
            },
        });
    }

    const data = validateData.data.body;
    const run = runService.createRun(data);

    res.location(`/api/runs/${run.run_id}`);
    return res.status(202).json({ run_id: run.run_id });
}

export function getRun(req: Request<{ id: string }>, res: Response) {
    const run = runService.getRun(req.params.id);

    res.set("Cache-Control", "no-store");

    if (!run) {
        return res.status(404).json({
            error: { code: "not_found", message: "Run not found." },
        });
    }

    return res.status(200).json(run);
}
