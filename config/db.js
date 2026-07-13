const sql = require("mssql/msnodesqlv8");

const config = {
    server: "AYU1600\\SQLEXPRESS",
    database: "FinSightDB",
    driver: "msnodesqlv8",
    options: {
        trustedConnection: true,
        trustServerCertificate: true
    },
    connectionString:
        "Driver={ODBC Driver 18 for SQL Server};Server=AYU1600\\SQLEXPRESS;Database=FinSightDB;Trusted_Connection=Yes;TrustServerCertificate=Yes;"
};

async function connectDB() {
    try {
        await sql.connect(config);
        console.log("✅ SQL Server Connected Successfully");
    } catch (err) {
        console.error("❌ Database Error:");
        console.error(err);
    }
}

module.exports = {
    connectDB,
    sql
};