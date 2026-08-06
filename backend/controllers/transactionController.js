const Transaction = require("../models/Transaction");
const User = require("../models/User");
const { validationResult } = require("express-validator");
const { exportTransactionsToExcel } = require("../utils/excelExport");

// CREATE TRANSACTION (single & bulk)
exports.createTransaction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const data = req.body;

    if (Array.isArray(data)) {
      const transactionsWithUser = data.map((t) => ({ ...t, user: req.user.id }));
      const inserted = await Transaction.insertMany(transactionsWithUser);
      return res.status(201).json({ message: "Transactions added", inserted });
    }

    const { amount, type, category, date, notes } = data;

    const transaction = await Transaction.create({
      amount,
      type,
      category,
      date,
      notes,
      user: req.user.id,
    });

    res.status(201).json({ message: "Transaction created", transaction });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// GET TRANSACTIONS (with filters & pagination)
exports.getTransactions = async (req, res) => {
  try {
    let { type, category, startDate, endDate, page = 1, limit = 10, search } = req.query;

    page = parseInt(page) > 0 ? parseInt(page) : 1;
    limit = parseInt(limit) > 0 ? parseInt(limit) : 10;

    const filter = {};

    if (type) filter.type = type;
    if (category) filter.category = category;
    if (search) filter.notes = { $regex: search, $options: "i" };
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    const total = await Transaction.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    const transactions = await Transaction.find(filter)
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.status(200).json({
      page,
      limit,
      total,
      totalPages,
      transactions,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// UPDATE TRANSACTION
exports.updateTransaction = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const transaction = await Transaction.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!transaction) return res.status(404).json({ message: "Transaction not found" });

    res.status(200).json({ message: "Transaction updated", transaction });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

exports.exportTransactionsExcel = async (req, res) => {
  try {
    let { range, startDate, endDate, type, category } = req.query;

    const filter = {};

    if (type) filter.type = type;
    if (category) filter.category = category;

    const now = new Date();
    let rangeLabel = "All time";

    if (range === "7d") {
      filter.date = { $gte: new Date(now - 7 * 24 * 60 * 60 * 1000) };
      rangeLabel = "Last 7 days";
    } else if (range === "30d") {
      filter.date = { $gte: new Date(now - 30 * 24 * 60 * 60 * 1000) };
      rangeLabel = "Last 30 days";
    } else if (range === "custom") {
      if (!startDate || !endDate) {
        return res.status(400).json({
          message: "startDate and endDate are required when range=custom",
        });
      }
      filter.date = {
        $gte: new Date(startDate),
        $lte: new Date(new Date(endDate).setHours(23, 59, 59, 999)),
      };
      rangeLabel = `${startDate} to ${endDate}`;
    } else if (startDate || endDate) {
      // fall back to the same startDate/endDate style getTransactions supports
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
      rangeLabel = `${startDate || "..."} to ${endDate || "..."}`;
    }

    const transactions = await Transaction.find(filter).sort({ date: 1 }).lean();

    if (transactions.length === 0) {
      return res.status(404).json({ message: "No transactions found for the given filters" });
    }

    const currentUser = await User.findById(req.user.id).select("name email").lean();

    await exportTransactionsToExcel(res, transactions, {
      rangeLabel,
      generatedBy: currentUser?.name || currentUser?.email,
    });
  } catch (error) {
    console.error("Excel export failed:", error);
    if (!res.headersSent) {
      res.status(500).json({ message: "Server error", error: error.message });
    }
  }
};

// DELETE TRANSACTION
exports.deleteTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findByIdAndDelete(req.params.id);
    if (!transaction) return res.status(404).json({ message: "Transaction not found" });

    res.status(200).json({ message: "Transaction deleted" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};