
import { pool } from "../config/db.js";

// ==========================================
// CREATE COD ORDER ONLY
// ==========================================

export const createOrder = async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    const userId = req.user.id;

    const { items, paymentMethod, addressId } = req.body;

    // ONLY COD ALLOWED THROUGH THIS ENDPOINT
    if (paymentMethod !== "cod") {
      return res.status(400).json({
        success: false,
        message:
          "Online payments must be completed through Razorpay.",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Order items are required.",
      });
    }

    // VALIDATE ADDRESS ID
    const parsedAddressId = Number(addressId);

    if (
      !Number.isSafeInteger(parsedAddressId) ||
      parsedAddressId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid delivery address.",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // =====================================
    // VERIFY DELIVERY ADDRESS
    // =====================================

    const addressResult = await client.query(
      `SELECT
        id,
        name,
        mobile,
        pincode,
        locality,
        state,
        city,
        address_line,
        landmark,
        alt_phone,
        address_type
       FROM addresses
       WHERE id = $1 AND user_id = $2`,
      [parsedAddressId, userId]
    );

    if (addressResult.rows.length === 0) {
      const error = new Error(
        "Selected delivery address was not found."
      );

      error.statusCode = 400;
      throw error;
    }

    const address = addressResult.rows[0];

    // ADDRESS SNAPSHOT
    const deliveryAddress = {
      addressId: address.id,
      name: address.name,
      mobile: address.mobile,
      pincode: address.pincode,
      locality: address.locality,
      state: address.state,
      city: address.city,
      addressLine: address.address_line,
      landmark: address.landmark,
      altPhone: address.alt_phone,
      addressType: address.address_type,
    };

    // =====================================
    // VALIDATE PRODUCTS AND CALCULATE TOTAL
    // =====================================

    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const productId = item._id || item.id;
      const quantity = Number(item.quantity);
      const selectedSize = item.selectedSize || "";

      if (!productId) {
        const error = new Error("Product ID is missing.");
        error.statusCode = 400;
        throw error;
      }

      if (!Number.isInteger(quantity) || quantity <= 0) {
        const error = new Error("Invalid product quantity.");
        error.statusCode = 400;
        throw error;
      }

      // FETCH REAL PRODUCT DETAILS FROM DATABASE
      const productResult = await client.query(
        `SELECT id, name, price, image, sizes
         FROM products
         WHERE id = $1`,
        [productId]
      );

      if (productResult.rows.length === 0) {
        const error = new Error(
          `Product not found: ${productId}`
        );

        error.statusCode = 400;
        throw error;
      }

      const product = productResult.rows[0];

      // VALIDATE SELECTED SIZE
      if (
        Array.isArray(product.sizes) &&
        product.sizes.length > 0 &&
        selectedSize &&
        !product.sizes.includes(selectedSize)
      ) {
        const error = new Error(
          `Selected size is not available for ${product.name}.`
        );

        error.statusCode = 400;
        throw error;
      }

      const price = Number(product.price);

      if (!Number.isFinite(price) || price < 0) {
        const error = new Error("Invalid product price.");
        error.statusCode = 400;
        throw error;
      }

      subtotal += price * quantity;

      orderItems.push({
        productId: product.id,
        productName: product.name,
        productImage: product.image,
        price,
        quantity,
        selectedSize,
      });
    }

    // =====================================
    // DELIVERY CHARGE
    // =====================================

    const deliveryCharge = subtotal >= 999 ? 0 : 49;

    const totalAmount = subtotal + deliveryCharge;

    // =====================================
    // CREATE COD ORDER
    // =====================================

    const orderResult = await client.query(
      `INSERT INTO orders (
        user_id,
        total_amount,
        delivery_charge,
        payment_method,
        status,
        payment_status,
        delivery_address
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING
        id,
        user_id,
        total_amount,
        delivery_charge,
        payment_method,
        status,
        payment_status,
        delivery_address,
        created_at,
        updated_at`,
      [
        userId,
        totalAmount,
        deliveryCharge,
        "cod",
        "PLACED",
        "PENDING",
        JSON.stringify(deliveryAddress),
      ]
    );

    const order = orderResult.rows[0];

    // =====================================
    // INSERT ORDER ITEMS
    // =====================================

    for (const item of orderItems) {
      await client.query(
        `INSERT INTO order_items (
          order_id,
          product_id,
          product_name,
          product_image,
          price,
          quantity,
          selected_size
        )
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

    // =====================================
    // COMMIT TRANSACTION
    // =====================================

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(201).json({
      success: true,
      message: "COD order placed successfully.",

      order: {
        id: order.id,
        orderId: `SS${order.id}`,
        totalAmount: Number(order.total_amount),
        deliveryCharge: Number(order.delivery_charge),
        paymentMethod: order.payment_method,
        paymentStatus: order.payment_status,
        status: order.status,
        deliveryAddress: order.delivery_address,
        createdAt: order.created_at,
        updatedAt: order.updated_at,
        items: orderItems,
      },
    });
  } catch (error) {
    if (client && transactionStarted) {
      await client.query("ROLLBACK");
      transactionStarted = false;
    }

    console.error("Create COD order error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 400
          ? error.message
          : "Failed to place order.",
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};


// ==========================================
// GET MY ORDERS
// ==========================================

export const getMyOrders = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT
        o.id,
        o.user_id,
        o.total_amount,
        o.delivery_charge,
        o.payment_method,
        o.payment_status,
        o.delivery_address,
        o.status,
        o.created_at,
        o.updated_at,

        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'productId', oi.product_id,
              'productName', oi.product_name,
              'productImage', oi.product_image,
              'price', oi.price,
              'quantity', oi.quantity,
              'selectedSize', oi.selected_size
            )
            ORDER BY oi.id
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items

      FROM orders o

      LEFT JOIN order_items oi
        ON o.id = oi.order_id

      WHERE o.user_id = $1

      GROUP BY
        o.id,
        o.user_id,
        o.total_amount,
        o.delivery_charge,
        o.payment_method,
        o.payment_status,
        o.delivery_address,
        o.status,
        o.created_at,
        o.updated_at

      ORDER BY o.created_at DESC`,
      [userId]
    );

    const orders = result.rows.map((order) => ({
      id: order.id,
      orderId: `SS${order.id}`,
      totalAmount: Number(order.total_amount),
      deliveryCharge: Number(order.delivery_charge),
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      deliveryAddress: order.delivery_address,
      status: order.status,
      createdAt: order.created_at,
      updatedAt: order.updated_at,
      items: order.items,
    }));

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get my orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch orders.",
    });
  }
};


// ==========================================
// GET ORDER BY ID
// ==========================================

export const getOrderById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    if (!id || !/^SS\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const numericOrderId = Number(id.slice(2));

    if (
      !Number.isSafeInteger(numericOrderId) ||
      numericOrderId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID.",
      });
    }

    const result = await pool.query(
      `SELECT
        o.id,
        o.user_id,
        o.total_amount,
        o.delivery_charge,
        o.payment_method,
        o.payment_status,
        o.delivery_address,
        o.status,
        o.created_at,
        o.updated_at,

        COALESCE(
          json_agg(
            json_build_object(
              'id', oi.id,
              'productId', oi.product_id,
              'productName', oi.product_name,
              'productImage', oi.product_image,
              'price', oi.price,
              'quantity', oi.quantity,
              'selectedSize', oi.selected_size
            )
            ORDER BY oi.id
          ) FILTER (WHERE oi.id IS NOT NULL),
          '[]'
        ) AS items

      FROM orders o

      LEFT JOIN order_items oi
        ON o.id = oi.order_id

      WHERE o.id = $1
        AND o.user_id = $2

      GROUP BY
        o.id,
        o.user_id,
        o.total_amount,
        o.delivery_charge,
        o.payment_method,
        o.payment_status,
        o.delivery_address,
        o.status,
        o.created_at,
        o.updated_at`,
      [numericOrderId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const order = result.rows[0];

    return res.status(200).json({
      success: true,

      order: {
        id: order.id,
        orderId: `SS${order.id}`,
        totalAmount: Number(order.total_amount),
        deliveryCharge: Number(order.delivery_charge),
        paymentMethod: order.payment_method,
        paymentStatus: order.payment_status,
        deliveryAddress: order.delivery_address,
        status: order.status,
        createdAt: order.created_at,
        updatedAt: order.updated_at,
        items: order.items,
      },
    });
  } catch (error) {
    console.error("Get order by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch order.",
    });
  }
};

