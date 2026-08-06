const express = require("express");
const {
  createTransaction,
  getTransactions,
  exportTransactionsExcel,
  updateTransaction,
  deleteTransaction
} = require("../controllers/transactionController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

// Create transaction (single or bulk)
router.post(
  "/",
  authMiddleware,
  roleMiddleware("admin", "analyst"),
  createTransaction
);

// Get transactions with filters, search, pagination
// Example: /api/transactions?type=income&category=Food&page=1&limit=5&search=restaurant
router.get(
  "/",
  authMiddleware,
  roleMiddleware("admin", "analyst", "viewer"),
  getTransactions
);

// Export transactions to Excel
// Example: /api/transactions/export/excel?range=30d&type=expense&category=Food
router.get(
  "/export/excel",
  authMiddleware,
  roleMiddleware("admin", "analyst", "viewer"),
  exportTransactionsExcel
);

// Update transaction
router.patch(
  "/:id",
  authMiddleware,
  roleMiddleware("admin", "analyst"),
  updateTransaction
);

// Delete transaction
router.delete(
  "/:id",
  authMiddleware,
  roleMiddleware("admin"),
  deleteTransaction
);

module.exports = router;