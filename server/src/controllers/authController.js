const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });

exports.register = async (req, res) => {
  try {
    const { name, email, password, role, idNumber } = req.body;

    if (!name || !email || !password || !role || !idNumber) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (!["student", "lecturer"].includes(role)) {
      return res.status(400).json({ message: "Role must be student or lecturer" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const exists = await pool.query(
      "SELECT id FROM users WHERE email = $1 OR id_number = $2",
      [email.toLowerCase().trim(), idNumber.trim()]
    );
    if (exists.rows.length > 0) {
      return res.status(409).json({ message: "Email or ID number is already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, email, role, id_number, password_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, email, role, id_number`,
      [name.trim(), email.toLowerCase().trim(), role, idNumber.trim(), passwordHash]
    );

    const user = result.rows[0];
    res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const result = await pool.query("SELECT * FROM users WHERE email = $1", [
      email.toLowerCase().trim(),
    ]);
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      id_number: user.id_number,
    };
    res.json({ token: signToken(safeUser), user: safeUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};

// Student or lecturer resets a forgotten password using ID number + email
exports.resetPassword = async (req, res) => {
  try {
    const { idNumber, email, newPassword } = req.body;

    if (!idNumber || !email || !newPassword) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const result = await pool.query(
      "SELECT id FROM users WHERE id_number = $1 AND email = $2",
      [idNumber.trim(), email.toLowerCase().trim()]
    );

    // Same message whether the ID or the email is wrong
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "The details you entered do not match any account" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [
      passwordHash,
      result.rows[0].id,
    ]);

    res.json({ message: "Password reset successful. You can now log in." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error. Please try again." });
  }
};