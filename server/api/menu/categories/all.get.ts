// GET /api/menu/categories/all — list ALL categories including inactive (for the builder)
import { listCategoriesIncludingInactive } from "../../../utils/db.ts";

export default defineEventHandler(() => {
  return listCategoriesIncludingInactive();
});
