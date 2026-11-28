
import dotenv from "dotenv";
import { pool } from "./config/db.js";

dotenv.config();

const sessionId = "43e86a51-20d1-42f9-926f-973ecf8feb7d";

const checkMemory = async () => {
  try {
    const result = await pool.query(
      `SELECT
        session_id,
        collection,
        context,
        jsonb_array_length(history) AS history_count,
        history
      FROM style_agent_sessions
      WHERE session_id = $1`,
      [sessionId]
    );

    if (result.rows.length === 0) {
      console.log("Session not found.");
      return;
    }

    console.log("SAVED SESSION MEMORY:");
    console.log(JSON.stringify(result.rows[0], null, 2));
  } catch (error) {
    console.error("Memory verification failed:", error.message);
  } finally {
    await pool.end();
  }
};

checkMemory();
