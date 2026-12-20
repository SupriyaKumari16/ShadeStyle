
import crypto from "crypto";
import { pool } from "../config/db.js";
import razorpay from "../config/razorpay.js";

// ==========================================
// CREATE RAZORPAY ORDER
// ==========================================

export const createRazorpayOrder = async (req, res) => {
  let client;

  try {
    const userId = req.user.id;
    const { paymentMethod } = req.body;

    const allowedMethods = ["upi", "card", "netbanking"];

    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method.",
      });
    }

    // GET USER CART FROM DATABASE
    const cartResult = await pool.query(
      `SELECT ci.product_id, ci.quantity, ci.selected_size,
              p.name, p.price, p.image, p.sizes
       FROM cart_items ci
       INNER JOIN products p ON ci.product_id = p.id
       WHERE ci.user_id = $1
       ORDER BY ci.created_at ASC`,
      [userId]
    );

    if (cartResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    let subtotal = 0;

    const orderItems = cartResult.rows.map((item) => {
      const quantity = Number(item.quantity);
      const price = Number(item.price);
      const selectedSize = item.selected_size || "";

      if (
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        !Number.isFinite(price) ||
        price < 0
      ) {
        throw new Error("Invalid cart item.");
      }

      if (
        Array.isArray(item.sizes) &&
        item.sizes.length > 0 &&
        selectedSize &&
        !item.sizes.includes(selectedSize)
      ) {
        throw new Error("Invalid product size.");
      }

      subtotal += price * quantity;

      return {
        productId: item.product_id,
        productName: item.name,
        productImage: item.image,
        price,
        quantity,
        selectedSize,
      };
    });

    // SERVER-SIDE TOTAL CALCULATION
    const deliveryCharge = subtotal >= 999 ? 0 : 49;
    const totalAmount = subtotal + deliveryCharge;

    const amountInPaise = Math.round(totalAmount * 100);

    if (
      !Number.isSafeInteger(amountInPaise) ||
      amountInPaise <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment amount.",
      });
    }

    // CREATE ORDER WITH RAZORPAY
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `SS_${userId}_${Date.now()}`,
      notes: {
        userId: String(userId),
      },
    });

    // SAVE ORDER IN POSTGRESQL
    client = await pool.connect();

    try {
      await client.query("BEGIN");

      const orderResult = await client.query(
        `INSERT INTO orders
         (user_id, total_amount, delivery_charge, payment_method,
          status, razorpay_order_id, payment_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, total_amount, delivery_charge, status`,
        [
          userId,
          totalAmount,
          deliveryCharge,
          paymentMethod,
          "PENDING",
          razorpayOrder.id,
          "PENDING",
        ]
      );

      const order = orderResult.rows[0];

      for (const item of orderItems) {
        await client.query(
          `INSERT INTO order_items
           (order_id, product_id, product_name, product_image,
            price, quantity, selected_size)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            order.id,
            item.productId,
            item.productName,
            item.productImage,
            item.price,
            item.quantity,
            item.selectedSize,
          ]
        );
      }

      await client.query("COMMIT");

      return res.status(201).json({
        success: true,
        message: "Razorpay order created successfully.",
        keyId: process.env.RAZORPAY_KEY_ID,
        internalOrderId: order.id,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        totalAmount: Number(order.total_amount),
        deliveryCharge: Number(order.delivery_charge),
        paymentMethod,
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
      client = null;
    }
  } catch (error) {
    console.error("Create Razorpay order error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create payment order.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};


// ==========================================
// VERIFY RAZORPAY PAYMENT
// ==========================================

export const verifyRazorpayPayment = async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    const userId = req.user.id;

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    // CHECK REQUIRED FIELDS
    if (
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string" ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !/^[a-f0-9]{64}$/i.test(razorpay_signature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment verification details.",
      });
    }

    const secret = process.env.RAZORPAY_KEY_SECRET;

    if (!secret) {
      throw new Error("Razorpay secret is not configured.");
    }

    // STEP 1: FIND ORDER IN OUR DATABASE
    const orderResult = await pool.query(
      `SELECT id, user_id, total_amount, status,
              payment_status, razorpay_order_id,
              razorpay_payment_id
       FROM orders
       WHERE razorpay_order_id = $1
         AND user_id = $2`,
      [razorpay_order_id, userId]
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const order = orderResult.rows[0];

    // STEP 2: CHECK ALREADY VERIFIED PAYMENT
    if (order.payment_status === "PAID") {
      if (order.razorpay_payment_id !== razorpay_payment_id) {
        return res.status(409).json({
          success: false,
          message: "A different payment is already linked to this order.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Payment already verified.",
        orderId: order.id,
        paymentStatus: "PAID",
      });
    }

    if (order.payment_status !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: "This order cannot be verified.",
      });
    }

    // STEP 3: GENERATE EXPECTED SIGNATURE
    // Uses the order ID stored in our database.

    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(
        `${order.razorpay_order_id}|${razorpay_payment_id}`
      )
      .digest("hex");

    const expectedBuffer = Buffer.from(
      expectedSignature,
      "hex"
    );

    const receivedBuffer = Buffer.from(
      razorpay_signature,
      "hex"
    );

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(
        expectedBuffer,
        receivedBuffer
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature.",
      });
    }

    // STEP 4: FETCH ACTUAL PAYMENT FROM RAZORPAY
    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    // STEP 5: VERIFY PAYMENT ORDER ID
    if (payment.order_id !== order.razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Payment does not belong to this order.",
      });
    }

    // STEP 6: VERIFY AMOUNT
    const expectedAmount = Math.round(
      Number(order.total_amount) * 100
    );

    if (
      !Number.isSafeInteger(expectedAmount) ||
      payment.amount !== expectedAmount
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment amount does not match the order.",
      });
    }

    // STEP 7: VERIFY CURRENCY
    if (payment.currency !== "INR") {
      return res.status(400).json({
        success: false,
        message: "Invalid payment currency.",
      });
    }

    // STEP 8: ONLY ACCEPT CAPTURED PAYMENTS
    if (
      payment.status !== "captured" ||
      payment.captured !== true
    ) {
      return res.status(409).json({
        success: false,
        message: "Payment is not captured yet.",
        paymentStatus: payment.status,
      });
    }

    // STEP 9: UPDATE DATABASE TRANSACTIONALLY
    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // LOCK ORDER TO PREVENT DUPLICATE PROCESSING
    const lockedOrderResult = await client.query(
      `SELECT id, payment_status, razorpay_payment_id
       FROM orders
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [order.id, userId]
    );

    if (lockedOrderResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const lockedOrder = lockedOrderResult.rows[0];

    // HANDLE REPEATED VERIFICATION
    if (lockedOrder.payment_status === "PAID") {
      await client.query("COMMIT");
      transactionStarted = false;

      if (
        lockedOrder.razorpay_payment_id !==
        razorpay_payment_id
      ) {
        return res.status(409).json({
          success: false,
          message: "A different payment is already linked to this order.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Payment already verified.",
        orderId: order.id,
        paymentStatus: "PAID",
      });
    }

    if (lockedOrder.payment_status !== "PENDING") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "Order is no longer pending.",
      });
    }

    // MARK ORDER AS PAID
    await client.query(
      `UPDATE orders
       SET razorpay_payment_id = $1,
           payment_status = 'PAID',
           status = 'PLACED',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND user_id = $3`,
      [
        razorpay_payment_id,
        order.id,
        userId,
      ]
    );

    // CLEAR CART ONLY AFTER VERIFIED PAYMENT
    await client.query(
      `DELETE FROM cart_items
       WHERE user_id = $1`,
      [userId]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully.",
      orderId: order.id,
      paymentId: razorpay_payment_id,
      paymentStatus: "PAID",
    });
  } catch (error) {
    if (client && transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Payment verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Payment verification failed.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};



