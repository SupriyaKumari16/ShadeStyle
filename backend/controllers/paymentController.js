
import { pool } from "../config/db.js";
import razorpay from "../config/razorpay.js";

// CREATE RAZORPAY ORDER
export const createRazorpayOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { paymentMethod } = req.body;

    const allowedMethods = [
      "upi",
      "card",
      "netbanking",
    ];

    if (!allowedMethods.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    }

    // Fetch cart and actual product prices from PostgreSQL
    const cartResult = await pool.query(
      `
      SELECT
        ci.product_id,
        ci.quantity,
        ci.selected_size,
        p.name,
        p.price,
        p.image,
        p.sizes

      FROM cart_items ci

      INNER JOIN products p
        ON ci.product_id = p.id

      WHERE ci.user_id = $1

      ORDER BY ci.created_at ASC
      `,
      [userId]
    );

    if (cartResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty",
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
        throw new Error("Invalid cart item details");
      }

      if (
        Array.isArray(item.sizes) &&
        item.sizes.length > 0 &&
        selectedSize &&
        !item.sizes.includes(selectedSize)
      ) {
        throw new Error(
          `Selected size is unavailable for ${item.name}`
        );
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

    // Keep the existing backend delivery rule
    const deliveryCharge = subtotal >= 999 ? 0 : 49;
    const totalAmount = subtotal + deliveryCharge;

    const amountInPaise = Math.round(totalAmount * 100);

    if (
      !Number.isSafeInteger(amountInPaise) ||
      amountInPaise <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment amount",
      });
    }

    // Create Razorpay Test Mode order
    const razorpayOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `SS_${userId}_${Date.now()}`,
      notes: {
        userId: String(userId),
      },
    });

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // Save internal order as PENDING
      const orderResult = await client.query(
        `
        INSERT INTO orders (
          user_id,
          total_amount,
          delivery_charge,
          payment_method,
          status,
          razorpay_order_id,
          payment_status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, total_amount, delivery_charge, status
        `,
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

      // Save order items
      for (const item of orderItems) {
        await client.query(
          `
          INSERT INTO order_items (
            order_id,
            product_id,
            product_name,
            product_image,
            price,
            quantity,
            selected_size
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          `,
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
        message: "Razorpay order created successfully",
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
    }
  } catch (error) {
    console.error("Create Razorpay order error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to create payment order",
    });
  }
};
