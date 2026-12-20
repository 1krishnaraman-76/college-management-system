import { Router } from "express";
import {
  addFee,
  addPayment,
  downloadReceiptPdf,
  fetchFees,
  fetchPayments,
} from "../controllers/finance.controller.js";
import { authenticate, authorizeRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  createFeeSchema,
  feesQuerySchema,
  recordPaymentSchema,
} from "../validators/operations.validator.js";

const router = Router();
router.use(authenticate);

const financeReaders = ["super_admin", "college_admin", "principal", "accountant"];
const financeWriters = ["super_admin", "college_admin", "accountant"];

router.get(
  "/fees",
  authorizeRoles(...financeReaders),
  validate({ query: feesQuerySchema }),
  fetchFees
);
router.post(
  "/fees",
  authorizeRoles(...financeWriters),
  validate({ body: createFeeSchema }),
  addFee
);
router.get("/payments", authorizeRoles(...financeReaders), fetchPayments);
router.post(
  "/payments",
  authorizeRoles(...financeWriters),
  validate({ body: recordPaymentSchema }),
  addPayment
);

// Receipt PDF download (authorized per student/parent/accountant/admin inside service)
router.get(
  "/payments/:id/receipt",
  validate({ params: idParamSchema }),
  downloadReceiptPdf
);

export default router;
