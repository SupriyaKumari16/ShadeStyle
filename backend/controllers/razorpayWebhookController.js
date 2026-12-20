
import crypto from "crypto";
import { pool } from "../config/db.js";

// ==========================================
// RAZORPAY WEBHOOK
// ==========================================

export const razorpayWebhook = async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
      throw new Error("Razorpay webhook secret is not configured.");
    }

    // STEP 1: GET RAW BODY AND SIGNATURE
    const rawBody = req.body;
    const signature = req.get("x-razorpay-signature");
    const eventId = req.get("x-razorpay-event-id");

    if (
      !Buffer.isBuffer(rawBody) ||
      !signature ||
      !/^[a-f0-9]{64}$/i.test(signature) ||
      !eventId ||
      eventId.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook request.",
      });
    }

    // STEP 2: VERIFY WEBHOOK SIGNATURE
    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest();

    const receivedSignature = Buffer.from(signature, "hex");

    if (
      expectedSignature.length !== receivedSignature.length ||
      !crypto.timingSafeEqual(
        expectedSignature,
        receivedSignature
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature.",
      });
    }

    // STEP 3: PARSE VERIFIED PAYLOAD
    let event;

    try {
      event = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook payload.",
      });
    }

    const eventType = event.event;

    if (
      typeof eventType !== "string" ||
      eventType.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook event type.",
      });
    }

    // STEP 4: START DATABASE TRANSACTION
    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // STEP 5: STORE EVENT AND PREVENT DUPLICATES
    const eventResult = await client.query(
      `INSERT INTO razorpay_webhook_events
       (event_id, event_type, payload)
       VALUES ($1, $2, $3)
       ON CONFLICT (event_id) DO NOTHING
       RETURNING event_id`,
      [
        eventId,
        eventType,
        JSON.stringify(event),
      ]
    );

    // SAME EVENT ALREADY PROCESSED
    if (eventResult.rows.length === 0) {
      await client.query("COMMIT");
      transactionStarted = false;

      return res.status(200).json({
        success: true,
        message: "Duplicate webhook ignored.",
      });
    }

    // STEP 6: PROCESS PAYMENT SUCCESS EVENTS
    if (
      eventType === "payment.captured" ||
      eventType === "order.paid"
    ) {
      const payment = event.payload?.payment?.entity;

      if (!payment) {
        throw new Error(
          "Payment entity missing from webhook payload."
        );
      }

      const {
        id: paymentId,
        order_id: razorpayOrderId,
        amount,
        currency,
        status,
        captured,
      } = payment;

      if (
        !paymentId ||
        !razorpayOrderId ||
        !Number.isSafeInteger(amount) ||
        amount <= 0
      ) {
        throw new Error("Invalid payment details in webhook.");
      }

      // ONLY ACCEPT CAPTURED PAYMENTS
      if (status !== "captured" || captured !== true) {
        throw new Error("Webhook payment is not captured.");
      }

      if (currency !== "INR") {
        throw new Error("Invalid payment currency.");
      }

      // STEP 7: FIND AND LOCK OUR ORDER
      const orderResult = await client.query(
        `SELECT
           id,
           user_id,
           total_amount,
           payment_status,
           razorpay_payment_id
         FROM orders
         WHERE razorpay_order_id = $1
         FOR UPDATE`,
        [razorpayOrderId]
      );

      if (orderResult.rows.length === 0) {
        throw new Error("Matching order not found.");
      }

      const order = orderResult.rows[0];

      // STEP 8: VERIFY PAYMENT AMOUNT
      const expectedAmount = Math.round(
        Number(order.total_amount) * 100
      );

      if (
        !Number.isSafeInteger(expectedAmount) ||
        amount !== expectedAmount
      ) {
        throw new Error("Webhook payment amount mismatch.");
      }

      // STEP 9: HANDLE ALREADY PAID ORDER
      if (order.payment_status === "PAID") {
        if (order.razorpay_payment_id !== paymentId) {
          throw new Error(
            "A different payment is already linked to this order."
          );
        }
      } else {
        if (order.payment_status !== "PENDING") {
          throw new Error("Order is not in pending payment state.");
        }

        // STEP 10: MARK ORDER AS PAID
        await client.query(
          `UPDATE orders
           SET razorpay_payment_id = $1,
               payment_status = 'PAID',
               status = 'PLACED',
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $2`,
          [paymentId, order.id]
        );

        // CLEAR CART AFTER VERIFIED PAYMENT
        await client.query(
          `DELETE FROM cart_items
           WHERE user_id = $1`,
          [order.user_id]
        );
      }
    }

    // OTHER EVENTS SUCH AS payment.failed ARE RECORDED
    // BUT DO NOT MARK THE ORDER AS FAILED HERE.
    // A CUSTOMER MAY RETRY PAYMENT ON THE SAME ORDER.

    // STEP 11: COMMIT EVENT AND ORDER UPDATE TOGETHER
    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Webhook processed successfully.",
    });
  } catch (error) {
    if (client && transactionStarted) {
      await client.query("ROLLBACK");
      transactionStarted = false;
    }

    console.error("Razorpay webhook error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};
