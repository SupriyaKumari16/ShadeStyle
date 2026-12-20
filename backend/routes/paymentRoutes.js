
import express from "express";

import {
  createRazorpayOrder,
  verifyRazorpayPayment,
} from "../controllers/paymentController.js";

import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// Create Razorpay payment order
router.post(
  "/create-order",
  authMiddleware,
  createRazorpayOrder
);

// Verify Razorpay payment signature
router.post(
  "/verify-payment",
  authMiddleware,
  verifyRazorpayPayment
);

export default router;



