import {
  createBook,
  deleteBook,
  issueBook,
  listBookIssues,
  listBooks,
  returnBook,
} from "../services/library.service.js";
import { extractRequestContext } from "../services/audit.service.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fetchBooks = asyncHandler(async (req, res) => {
  const queryParams = req.validated?.query || req.query;
  const data = await listBooks(queryParams);
  res.status(200).json(new ApiResponse(200, "Books fetched", data));
});

export const addBook = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const book = await createBook(body, req.user.id, ctx);
  res.status(201).json(new ApiResponse(201, "Book added to catalog", { book }));
});

export const removeBook = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  await deleteBook(id, req.user.id, ctx);
  res.status(200).json(new ApiResponse(200, "Book removed"));
});

export const fetchBookIssues = asyncHandler(async (req, res) => {
  const isStaff = req.user.roles?.some((r) =>
    ["super_admin", "college_admin", "librarian", "principal"].includes(r)
  );
  const items = await listBookIssues(isStaff ? req.query : { userId: req.user.id });
  res.status(200).json(new ApiResponse(200, "Book issues fetched", { items }));
});

export const createBookIssue = asyncHandler(async (req, res) => {
  const body = req.validated?.body || req.body;
  const ctx = extractRequestContext(req);
  const issue = await issueBook({ ...body, actorUserId: req.user.id, ctx });
  res.status(201).json(new ApiResponse(201, "Book issued", { issue }));
});

export const markBookReturned = asyncHandler(async (req, res) => {
  const { id } = req.validated?.params || req.params;
  const ctx = extractRequestContext(req);
  const issue = await returnBook(id, req.user.id, ctx);
  res.status(200).json(new ApiResponse(200, "Book returned", { issue }));
});
