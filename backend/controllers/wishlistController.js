
import { pool } from "../config/db.js";

// GET LOGGED-IN USER'S WISHLIST
export const getMyWishlist = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `
      SELECT
        wi.id AS wishlist_item_id,
        p.id,
        p.id AS "_id",
        p.name,
        p.price,
        p.rating,
        p.category,
        p.collection_type AS "collectionType",
        p.color,
        p.sizes,
        p.skin_tones AS "skinTones",
        p.image,
        p.images
      FROM wishlist_items wi
      INNER JOIN products p
        ON p.id = wi.product_id
      WHERE wi.user_id = $1
      ORDER BY wi.created_at DESC
      `,
      [userId]
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      wishlist: result.rows,
    });
  } catch (error) {
    console.error("Get wishlist error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch wishlist",
    });
  }
};


// ADD PRODUCT TO WISHLIST
export const addToWishlist = async (req, res) => {
  try {
    const userId = req.user.id;
    const { productId } = req.body;

    if (
      !productId ||
      !Number.isInteger(Number(productId)) ||
      Number(productId) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid product ID is required",
      });
    }

    const productResult = await pool.query(
      "SELECT id FROM products WHERE id = $1",
      [Number(productId)]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const result = await pool.query(
      `
      INSERT INTO wishlist_items (user_id, product_id)
      VALUES ($1, $2)
      ON CONFLICT (user_id, product_id)
      DO NOTHING
      RETURNING id, user_id, product_id
      `,
      [userId, Number(productId)]
    );

    res.status(200).json({
      success: true,
      message: result.rows.length
        ? "Product added to wishlist"
        : "Product is already in wishlist",
    });
  } catch (error) {
    console.error("Add wishlist error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add product to wishlist",
    });
  }
};


// REMOVE PRODUCT FROM WISHLIST
export const removeFromWishlist = async (req, res) => {
  try {
    const userId = req.user.id;
    const { productId } = req.params;

    if (
      !productId ||
      !Number.isInteger(Number(productId)) ||
      Number(productId) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid product ID is required",
      });
    }

    const result = await pool.query(
      `
      DELETE FROM wishlist_items
      WHERE user_id = $1
        AND product_id = $2
      RETURNING id
      `,
      [userId, Number(productId)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Wishlist item not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Product removed from wishlist",
    });
  } catch (error) {
    console.error("Remove wishlist error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove product from wishlist",
    });
  }
};
