import { Router } from "express";
import { inspectDatabase } from "../controllers/database.controller.js";

const router = Router();

router.get("/status", inspectDatabase);

export default router;
