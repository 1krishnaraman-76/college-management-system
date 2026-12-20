import {
  createFeeRecord,
  generatePaymentReceiptPdf,
  listFees,
  listPayments,
  recordFeePayment,
} from "../services/finance.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchFees = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listFees(queryParams);
  res.status(200).json(new ApiResponse(200, "Fees fetched", data));
});

export const addFee = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const fee = await createFeeRecord(body, req.user.id, ctx);
  res.status(201).json(new ApiResponse(201, "Fee record created", { fee }));
});

export const fetchPayments = asyncHandler(async (req, res) => {
  const items = await listPayments(req.query);
  res.status(200).json(new ApiResponse(200, "Payments fetched", { items }));
});

export const addPayment = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const payment = await recordFeePayment({
    ...body,
    actorUserId: req.user.id,
    ctx,
  });
  res.status(201).json(new ApiResponse(201, "Payment recorded", { payment }));
});

export const downloadReceiptPdf = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const { buffer, receipt } = await generatePaymentReceiptPdf(id, req.user);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="receipt-${receipt.receiptNumber}.pdf"`
  );
  res.send(buffer);
});
