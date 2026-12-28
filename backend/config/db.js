
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
      }
    : {
        user: process.env.DB_USER,
        host: process.env.DB_HOST,
        database: process.env.DB_NAME,
        password: process.env.DB_PASSWORD,
        port: process.env.DB_PORT,
      }
);

const connectDB = async () => {
  try {
    const connection = await pool.connect();

    console.log("PostgreSQL Connected successfully 🚀");

    connection.release();
  } catch (error) {
    console.error(
      "PostgreSQL connection failed:",
      error.message
    );

    throw error;
  }
};

export { pool };
export default connectDB;

