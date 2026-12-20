import {
  buildCsvBuffer,
  buildExcelBuffer,
  buildPdfBuffer,
  generateReportData,
  getAvailableReportTypes,
} from "../services/reports.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchReportTypes = asyncHandler(async (_req, res) => {
  res
    .status(200)
    .json(new ApiResponse(200, "Report types fetched", { items: getAvailableReportTypes() }));
});

export const previewReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const data = await generateReportData(type);
  res.status(200).json(new ApiResponse(200, "Report generated", data));
});

export const downloadReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const format = String(req.query.format || "csv").toLowerCase();
  const { title, rows } = await generateReportData(type);
  const fileBase = `${type}-report-${new Date().toISOString().slice(0, 10)}`;

  if (format === "xlsx" || format === "excel") {
    const buffer = await buildExcelBuffer(title, rows);
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileBase}.xlsx"`);
    return res.send(buffer);
  }

  if (format === "pdf") {
    const buffer = await buildPdfBuffer(title, rows);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${fileBase}.pdf"`);
    return res.send(buffer);
  }

  const buffer = buildCsvBuffer(rows);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${fileBase}.csv"`);
  return res.send(buffer);
});
