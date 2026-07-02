import { Router, type IRouter } from "express";
import healthRouter from "./health";
import botRouter from "./bot";
import postsRouter from "./posts";
import sourcesRouter from "./sources";
import settingsRouter from "./settings";
import logsRouter from "./logs";

const router: IRouter = Router();

router.use(healthRouter);
router.use(botRouter);
router.use(postsRouter);
router.use(sourcesRouter);
router.use(settingsRouter);
router.use(logsRouter);

export default router;
