import { Router } from "express";
import academicsRoutes from "./academics.routes.js";
import adminRoutes from "./admin.routes.js";
import authRoutes from "./auth.routes.js";
import campusRoutes from "./campus.routes.js";
import databaseRoutes from "./database.routes.js";
import examsRoutes from "./exams.routes.js";
import facultyRoutes from "./faculty.routes.js";
import financeRoutes from "./finance.routes.js";
import healthRoutes from "./health.routes.js";
import libraryRoutes from "./library.routes.js";
import metaRoutes from "./meta.routes.js";
import operationsRoutes from "./operations.routes.js";
import reportsRoutes from "./reports.routes.js";
import studentsRoutes from "./students.routes.js";
import subjectsRoutes from "./subjects.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/database", databaseRoutes);
router.use("/meta", metaRoutes);
router.use("/auth", authRoutes);
router.use("/academics", academicsRoutes);
router.use("/admin", adminRoutes);
router.use("/subjects", subjectsRoutes);
router.use("/students", studentsRoutes);
router.use("/faculty", facultyRoutes);
router.use("/operations", operationsRoutes);
router.use("/exams", examsRoutes);
router.use("/finance", financeRoutes);
router.use("/library", libraryRoutes);
router.use("/campus", campusRoutes);
router.use("/reports", reportsRoutes);

export default router;
