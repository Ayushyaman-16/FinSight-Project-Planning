const express = require("express");
const path = require("path");
const { connectDB, sql } = require("./config/db");
const session = require("express-session");
const PDFDocument = require("pdfkit");

const app = express();
const PORT = 3000;

// ==========================
// EJS Setup
// ==========================
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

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

        console.log(err);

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

            req.session.userId = result.recordset[0].UserID;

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

        console.log(err);
        res.send("Login Failed");

    }

});

// ==========================
// Dashboard Page
// ==========================
app.get("/dashboard", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    try {

        const income = await sql.query`
            SELECT * FROM Income
            WHERE UserID = ${req.session.userId}
            ORDER BY IncomeID DESC
        `;

        const monthlyIncomeData = await sql.query`
            SELECT
                DATENAME(MONTH, IncomeDate) AS Month,
                SUM(Amount) AS TotalIncome
            FROM Income
            WHERE UserID = ${req.session.userId}
            GROUP BY
                DATENAME(MONTH, IncomeDate),
                MONTH(IncomeDate)
            ORDER BY MONTH(IncomeDate)
        `;

        const expense = await sql.query`
            SELECT * FROM Expenses
            WHERE UserID = ${req.session.userId}
            ORDER BY ExpenseID DESC
        `;
                const monthlyExpenseData = await sql.query`
            SELECT
                DATENAME(MONTH, ExpenseDate) AS Month,
                SUM(Amount) AS TotalExpense
            FROM Expenses
            WHERE UserID = ${req.session.userId}
            GROUP BY
                DATENAME(MONTH, ExpenseDate),
                MONTH(ExpenseDate)
            ORDER BY MONTH(ExpenseDate)
        `;

        // ==========================
        // Expense Category Data (Pie Chart)
        // ==========================
        const categoryData = await sql.query`
            SELECT
                Category,
                SUM(Amount) AS Total
            FROM Expenses
            WHERE UserID = ${req.session.userId}
            GROUP BY Category
            ORDER BY Total DESC
        `;

        // ==========================
// Budget Data
// ==========================
const budgetResult = await sql.query`
    SELECT TOP 1 *
    FROM Budget
    WHERE UserID = ${req.session.userId}
    ORDER BY BudgetID DESC
`;

let monthlyBudget = 0;

if (budgetResult.recordset.length > 0) {
    monthlyBudget = Number(budgetResult.recordset[0].MonthlyBudget);
}

        // ==========================
        // Recent Transactions
        // ==========================
        const transactions = [

            ...income.recordset.map(item => ({
                Date: item.IncomeDate,
                Type: "Income",
                Name: item.Source,
                Amount: item.Amount
            })),

            ...expense.recordset.map(item => ({
                Date: item.ExpenseDate,
                Type: "Expense",
                Name: item.ExpenseName,
                Amount: item.Amount
            }))
                    ];

        transactions.sort((a, b) => new Date(b.Date) - new Date(a.Date));

        const totalIncome = income.recordset.reduce(
            (sum, item) => sum + Number(item.Amount),
            0
        );

        const totalExpense = expense.recordset.reduce(
            (sum, item) => sum + Number(item.Amount),
            0
        );

        const monthlyIncome = totalIncome;
        const monthlyExpense = totalExpense;

        const balance = totalIncome - totalExpense;

        // ==========================
// Budget Calculations
// ==========================
const remainingBudget = monthlyBudget - totalExpense;

let budgetUsedPercent = 0;

if (monthlyBudget > 0) {
    budgetUsedPercent = Math.round(
        (totalExpense / monthlyBudget) * 100
    );

    if (budgetUsedPercent > 100) {
        budgetUsedPercent = 100;
    }
}

const budgetStatus =
    totalExpense > monthlyBudget
        ? "Exceeded"
        : "Within Budget";

        res.render("dashboard/dashboard", {

            income: income.recordset,
            expense: expense.recordset,

            totalIncome,
            totalExpense,
            monthlyIncome,
            monthlyExpense,
            balance,

            transactions,

            monthlyIncomeData: monthlyIncomeData.recordset,
            monthlyExpenseData: monthlyExpenseData.recordset,

            // ==========================
            // Pie Chart Data
            // ==========================
            categoryData: categoryData.recordset,

            monthlyBudget,
            remainingBudget,
            budgetUsedPercent,
            budgetStatus,

        });

    } catch (err) {

        console.log(err);
        res.send("Dashboard Error");

    }

});



// ==========================
// Add Income
// ==========================
app.post("/add-income", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    const { source, amount } = req.body;
        try {

        await sql.query`
            INSERT INTO Income (UserID, Source, Amount)
            VALUES (${req.session.userId}, ${source}, ${amount})
        `;

        res.redirect("/dashboard");

    } catch (err) {

        console.log(err);
        res.send("Failed To Add Income");

    }

});

// ==========================
// Add Expense
// ==========================
app.post("/add-expense", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    const { expense, category, amount } = req.body;

    try {

        await sql.query`
            INSERT INTO Expenses
            (UserID, ExpenseName, Category, Amount, ExpenseDate)
            VALUES
            (
                ${req.session.userId},
                ${expense},
                ${category},
                ${amount},
                GETDATE()
            )
        `;

        res.redirect("/dashboard");

    } catch (err) {

        console.log(err);
        res.send("Failed To Add Expense");

    }

});

// ==========================
// Delete Expense
// ==========================
app.get("/delete-expense/:id", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }
        try {

        await sql.query`
            DELETE FROM Expenses
            WHERE ExpenseID = ${req.params.id}
            AND UserID = ${req.session.userId}
        `;

        res.redirect("/dashboard");

    } catch (err) {

        console.log(err);
        res.send("Delete Expense Failed");

    }

});

// ==========================
// Update Expense
// ==========================
app.post("/update-expense/:id", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    const { expense, amount } = req.body;

    try {

        await sql.query`
            UPDATE Expenses
            SET ExpenseName = ${expense},
                Amount = ${amount}
            WHERE ExpenseID = ${req.params.id}
            AND UserID = ${req.session.userId}
        `;

        res.redirect("/dashboard");

    } catch (err) {

        console.log(err);
        res.send("Update Expense Failed");

    }

});

// ==========================
// Edit Expense Page
// ==========================
app.get("/edit-expense/:id", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    try {
                const result = await sql.query`
            SELECT *
            FROM Expenses
            WHERE ExpenseID = ${req.params.id}
            AND UserID = ${req.session.userId}
        `;

        if (result.recordset.length === 0) {
            return res.send("Expense Not Found");
        }

        res.render("expenses/editExpense", {
            expense: result.recordset[0]
        });

    } catch (err) {

        console.log(err);
        res.send("Error");

    }

});

// ==========================
// Set / Update Budget
// ==========================
app.post("/set-budget", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    const { budget } = req.body;

    try {

        const existingBudget = await sql.query`
            SELECT *
            FROM Budget
            WHERE UserID = ${req.session.userId}
        `;

        if (existingBudget.recordset.length > 0) {

            await sql.query`
                UPDATE Budget
                SET MonthlyBudget = ${budget}
                WHERE UserID = ${req.session.userId}
            `;

        } else {

            await sql.query`
                INSERT INTO Budget (UserID, MonthlyBudget)
                VALUES (${req.session.userId}, ${budget})
            `;

        }

        res.redirect("/dashboard");

    } catch (err) {

        console.log(err);
        res.send("Budget Error");

    }

});

// ==========================
// Logout
// ==========================
app.get("/logout", (req, res) => {

    req.session.destroy(() => {
        res.redirect("/login");
    });

});

// ==========================
// Export PDF Report
// ==========================
app.get("/export-pdf", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    try {

        const income = await sql.query`
            SELECT *
            FROM Income
            WHERE UserID = ${req.session.userId}
        `;

        const expense = await sql.query`
            SELECT *
            FROM Expenses
            WHERE UserID = ${req.session.userId}
        `;

        const totalIncome = income.recordset.reduce(
            (sum, item) => sum + Number(item.Amount),
            0
        );

        const totalExpense = expense.recordset.reduce(
            (sum, item) => sum + Number(item.Amount),
            0
        );

        const balance = totalIncome - totalExpense;

        const doc = new PDFDocument();

        res.setHeader(
            "Content-Disposition",
            "attachment; filename=FinSight_Report.pdf"
        );

        res.setHeader(
            "Content-Type",
            "application/pdf"
        );

        doc.pipe(res);

        doc.fontSize(24)
   .fillColor("#0d6efd")
   .text("FinSight", {
       align: "center"
   });

doc.fontSize(16)
   .fillColor("black")
   .text("Personal Finance Report", {
       align: "center"
   });

doc.moveDown();

doc.fontSize(10)
   .fillColor("gray")
   .text(
       `Generated On: ${new Date().toLocaleString()}`,
       {
           align: "right"
       }
   );

doc.moveDown();

doc.lineWidth(1)
   .moveTo(50, doc.y)
   .lineTo(550, doc.y)
   .stroke();

doc.moveDown();

doc.fontSize(16)
   .fillColor("#198754")
   .text("Financial Summary");

doc.moveDown(0.5);

doc.fontSize(13)
   .fillColor("black")
   .text(`Total Income   : Rs. ${Number(totalIncome).toLocaleString()}`);

doc.text(`Total Expense : Rs. ${Number(totalExpense).toLocaleString()}`);

doc.text(`Balance       : Rs. ${Number(balance).toLocaleString()}`);

doc.moveDown();

        doc.moveDown();

doc.lineWidth(1)
   .moveTo(50, doc.y)
   .lineTo(550, doc.y)
   .stroke();

doc.moveDown();

doc.fontSize(16)
   .fillColor("#0d6efd")
   .text("Income History");

doc.moveDown(0.5);

doc.fontSize(12)
   .fillColor("black");

        income.recordset.forEach(item => {

            doc.text(
                `${item.Source}  -  ₹${item.Amount}`
            );

        });

        doc.moveDown();

        doc.moveDown();

doc.lineWidth(1)
   .moveTo(50, doc.y)
   .lineTo(550, doc.y)
   .stroke();

doc.moveDown();

doc.fontSize(16)
   .fillColor("#dc3545")
   .text("Expense History");

doc.moveDown(0.5);

doc.fontSize(12)
   .fillColor("black");

        expense.recordset.forEach(item => {

            doc.text(
                `${item.ExpenseName} (${item.Category}) - ₹${item.Amount}`
            );

        });

       doc.moveDown(2);

doc.lineWidth(1)
   .moveTo(50, doc.y)
   .lineTo(550, doc.y)
   .stroke();

doc.moveDown();

doc.fontSize(10)
   .fillColor("gray")
   .text(
       "Generated by FinSight Personal Finance Management System",
       {
           align: "center"
       }
   );
doc.end();
    } catch (err) {

        console.log(err);
        res.send("PDF Export Error");

    }

});

// ==========================
// Update Income
// ==========================
app.post("/update-income/:id", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    const { source, amount } = req.body;

    try {

        await sql.query`
            UPDATE Income
            SET Source = ${source},
                Amount = ${amount}
            WHERE IncomeID = ${req.params.id}
            AND UserID = ${req.session.userId}
        `;

        res.redirect("/dashboard");
            } catch (err) {

        console.log(err);
        res.send("Update Income Failed");

    }

});

// ==========================
// Delete Income
// ==========================
app.get("/delete-income/:id", async (req, res) => {

    try {

        await sql.query`
            DELETE FROM Income
            WHERE IncomeID = ${req.params.id}
            AND UserID = ${req.session.userId}
        `;

        res.redirect("/dashboard");

    } catch (err) {

        console.log(err);
        res.send("Delete Failed");

    }

});

// ==========================
// Edit Income Page
// ==========================
app.get("/edit-income/:id", async (req, res) => {

    if (!req.session.userId) {
        return res.redirect("/login");
    }

    try {

        const result = await sql.query`
            SELECT * FROM Income
            WHERE IncomeID = ${req.params.id}
            AND UserID = ${req.session.userId}
        `;

        if (result.recordset.length === 0) {
            return res.send("Income Not Found");
        }

        res.render("income/editIncome", {
            income: result.recordset[0]
        });

    } catch (err) {

        console.log(err);
        res.send("Error Loading Edit Income Page");

    }

});

// ==========================
// Start Server
// ==========================
app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});