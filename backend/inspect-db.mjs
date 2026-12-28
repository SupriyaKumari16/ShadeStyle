import { pool } from "./config/db.js";

try {
  const result = await pool.query(`
    SELECT
      o.id,
      o.total_amount,
      o.delivery_charge,
      COALESCE(SUM(oi.price * oi.quantity), 0) AS items_total,
      (
        o.total_amount - o.delivery_charge
        - COALESCE(SUM(oi.price * oi.quantity), 0)
      ) AS difference
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    GROUP BY o.id
    HAVING ABS(
      o.total_amount - o.delivery_charge
      - COALESCE(SUM(oi.price * oi.quantity), 0)
    ) > 0.01
    ORDER BY o.id;
  `);

  console.table(result.rows);
  console.log("Orders with amount mismatch:", result.rowCount);
} catch (error) {
  console.log("Database error:", error.message);
} finally {
  await pool.end();
}
