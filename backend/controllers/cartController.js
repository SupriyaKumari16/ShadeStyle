import { pool } from "../config/db.js";

// ADD TO CART
export const addToCart = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      productId,
      quantity = 1,
      selectedSize = "",
    } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: "Product ID is required",
      });
    }

    if (Number(quantity) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid quantity",
      });
    }

    // Check product exists
    const productResult = await pool.query(
      `
      SELECT id, name, price, image, sizes
      FROM products
      WHERE id = $1
      `,
      [productId]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const product = productResult.rows[0];

    // Validate selected size
    if (
      Array.isArray(product.sizes) &&
      product.sizes.length > 0 &&
      selectedSize &&
      !product.sizes.includes(selectedSize)
    ) {
      return res.status(400).json({
        success: false,
        message: "Selected size is not available",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO cart_items (
        user_id,
        product_id,
        quantity,
        selected_size
      )
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (user_id, product_id, selected_size)
      DO UPDATE SET
        quantity = cart_items.quantity + EXCLUDED.quantity,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
      `,
      [
        userId,
        productId,
        quantity,
        selectedSize,
      ]
    );

    res.status(200).json({
      success: true,
      message: "Product added to cart",
      cartItem: result.rows[0],
    });
  } catch (error) {
    console.error("Add to cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add product to cart",
    });
  }
};


// GET MY CART
export const getMyCart = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `
      SELECT
        ci.id AS cart_item_id,
        ci.product_id,
        ci.quantity,
        ci.selected_size,

        p.id,
        p.name,
        p.price,
        p.rating,
        p.category,
        p.collection_type AS "collectionType",
        p.color,
        p.sizes,
        p.skin_tones AS "skinTones",
        p.image

      FROM cart_items ci

      INNER JOIN products p
        ON ci.product_id = p.id

      WHERE ci.user_id = $1

      ORDER BY ci.created_at DESC
      `,
      [userId]
    );

    const cart = result.rows.map((item) => ({
      id: item.product_id,
      _id: item.product_id,

      name: item.name,
      price: Number(item.price),
      rating: Number(item.rating || 0),

      category: item.category,
      collectionType: item.collectionType,
      color: item.color,
      sizes: item.sizes,
      skinTones: item.skinTones,
      image: item.image,

      quantity: item.quantity,
      selectedSize: item.selected_size,

      cartItemId: item.cart_item_id,
    }));

    res.status(200).json({
      success: true,
      count: cart.length,
      cart,
    });
  } catch (error) {
    console.error("Get cart error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch cart",
    });
  }
};


// UPDATE CART QUANTITY
export const updateCartQuantity = async (req, res) => {
  try {
    const userId = req.user.id;
    const { productId } = req.params;

    const {
      quantity,
      selectedSize = "",
    } = req.body;

    if (!quantity || Number(quantity) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid quantity",
      });
    }

    const result = await pool.query(
      `
      UPDATE cart_items

      SET
        quantity = $1,
        updated_at = CURRENT_TIMESTAMP

      WHERE
        user_id = $2
        AND product_id = $3
        AND selected_size = $4

      RETURNING *
      `,
      [
        quantity,
        userId,
        productId,
        selectedSize,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Cart quantity updated",
      cartItem: result.rows[0],
    });
  } catch (error) {
    console.error(
      "Update cart quantity error:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Failed to update cart quantity",
    });
  }
};


// REMOVE FROM CART
export const removeFromCart = async (req, res) => {
  try {
    const userId = req.user.id;
    const { productId } = req.params;

    const {
      selectedSize = "",
    } = req.body;

    const result = await pool.query(
      `
      DELETE FROM cart_items

      WHERE
        user_id = $1
        AND product_id = $2
        AND selected_size = $3

      RETURNING *
      `,
      [
        userId,
        productId,
        selectedSize,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Product removed from cart",
    });
  } catch (error) {
    console.error(
      "Remove from cart error:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Failed to remove product from cart",
    });
  }
};


// CLEAR CART
export const clearCart = async (req, res) => {
  try {
    const userId = req.user.id;

    await pool.query(
      `
      DELETE FROM cart_items
      WHERE user_id = $1
      `,
      [userId]
    );

    res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
    });
  } catch (error) {
    console.error(
      "Clear cart error:",
      error
    );

    res.status(500).json({
      success: false,
      message: "Failed to clear cart",
    });
  }
};