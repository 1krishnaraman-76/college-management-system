import { Router } from "express";
import {
  addBook,
  createBookIssue,
  fetchBookIssues,
  fetchBooks,
  markBookReturned,
  removeBook,
} from "../controllers/library.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema, paginationQuerySchema } from "../validators/common.validator.js";
import { createBookSchema, issueBookSchema } from "../validators/operations.validator.js";

const router = Router();
router.use(authenticate);

const librarianRoles = ["super_admin", "college_admin", "librarian"];

router.get("/books", validate({ query: paginationQuerySchema }), fetchBooks);
router.post(
  "/books",
  authorizeRoles(...librarianRoles),
  validate({ body: createBookSchema }),
  addBook
);
router.delete(
  "/books/:id",
  authorizeRoles(...librarianRoles),
  validate({ params: idParamSchema }),
  removeBook
);

router.get("/issues", fetchBookIssues);
router.post(
  "/issues",
  authorizeRoles(...librarianRoles),
  validate({ body: issueBookSchema }),
  createBookIssue
);
router.patch(
  "/issues/:id/return",
  authorizeRoles(...librarianRoles),
  validate({ params: idParamSchema }),
  markBookReturned
);

export default router;
