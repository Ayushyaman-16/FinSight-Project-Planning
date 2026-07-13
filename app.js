const express = require("express");
const path = require("path");
const { connectDB, sql } = require("./config/db");
const session = require("express-session");

const app = express();
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

const PORT = 3000;

// ==========================
// Database Connection
// ==========================
connectDB();

// ==========================
// Middleware
// ==========================
app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
    secret: "finsight_secret_key",
    resave: false,
    saveUninitialized: false
}));

// ==========================
// Home Page
// ==========================
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "home", "index.html"));
});

// ==========================
// Login Page
// ==========================
app.get("/login", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "auth", "login.html"));
});

// ==========================
// Register Page
// ==========================
app.get("/register", (req, res) => {
    res.sendFile(path.join(__dirname, "views", "auth", "register.html"));
});

// ==========================
// Dashboard Page
// ==========================
app.get("/dashboard", async (req, res) => {

    try {

        const income = await sql.query`
            SELECT * FROM Income
        `;

        const expense = await sql.query`
            SELECT * FROM Expenses
        `;

        res.render("dashboard/dashboard", {

            income: income.recordset,
            expense: expense.recordset

        });

    } catch (err) {

        console.log(err);
        res.send("Dashboard Error");

    }

});

// ==========================
// Register User
// ==========================
app.post("/register", async (req, res) => {

    const { fullname, email, mobile, password } = req.body;

    try {

        await sql.query`
            INSERT INTO Users (FullName, Email, Mobile, Password)
            VALUES (${fullname}, ${email}, ${mobile}, ${password})
        `;

        res.send(`
            <script>
                alert("Registration Successful");
                window.location="/login";
            </script>
        `);

    } catch (err) {

        console.error(err);

        res.send(`
            <script>
                alert("Registration Failed or Email Already Exists");
                window.location="/register";
            </script>
        `);

    }

});

// ==========================
// Login User
// ==========================
app.post("/login", async (req, res) => {

    const { email, password } = req.body;

    try {

        const result = await sql.query`
            SELECT * FROM Users
            WHERE Email = ${email}
            AND Password = ${password}
        `;

        if (result.recordset.length > 0) {

            res.redirect("/dashboard");

        } else {

            res.send(`
                <script>
                    alert("Invalid Email or Password");
                    window.location="/login";
                </script>
            `);

        }

    } catch (err) {

        console.error(err);

        res.send("Login Failed");

    }

});

// ==========================
// Add Income
// ==========================
app.post("/add-income", async (req, res) => {

    const { source, amount } = req.body;

    try {

        await sql.query`
            INSERT INTO Income (UserID, Source, Amount)
            VALUES (1, ${source}, ${amount})
        `;

        res.send(`
            <script>
                alert("Income Added Successfully");
                window.location="/dashboard";
            </script>
        `);

    } catch (err) {

        console.error(err);

        res.send(`
            <script>
                alert("Failed to Add Income");
                window.location="/dashboard";
            </script>
        `);

    }

});

// ==========================
// Add Expense
// ==========================
app.post("/add-expense", async (req, res) => {

    const { expense, amount } = req.body;

    try {

        await sql.query`
            INSERT INTO Expenses (UserID, ExpenseName, Amount)
            VALUES (1, ${expense}, ${amount})
        `;

        res.send(`
            <script>
                alert("Expense Added Successfully");
                window.location="/dashboard";
            </script>
        `);

    } catch (err) {

        console.error(err);

        res.send(`
            <script>
                alert("Failed to Add Expense");
                window.location="/dashboard";
            </script>
        `);

    }

});

// ==========================
// Start Server
// ==========================
app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});






