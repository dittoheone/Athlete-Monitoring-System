const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../database/init");
const { JWT_SECRET, ADMIN_RECOVERY_KEY, BCRYPT_ROUNDS, SERVER_BOOT_ID } = require("../utils/config");
const { validateLogin, validateRegister } = require("../middleware/validators");
const logger = require("../utils/logger");
const { logActivity } = require("../utils/activityLogger");
const { authenticateToken, authorizeRole } = require("../middleware/auth");

const router = express.Router();

// Login
router.post("/login", validateLogin, async (req, res) => {
  try {
    const { password } = req.body;
    const email = req.body.email.toLowerCase();

    logger.info(`Login attempt for email: ${email}`);

    // Find user with team info
    const userResult = await pool.query(
      `
      SELECT u.*, 
        COALESCE(
          json_agg(
            json_build_object('id', t.id, 'name', t.name)
            ORDER BY t.id ASC
          ) FILTER (WHERE t.id IS NOT NULL), 
          '[]'
        ) as teams
      FROM users u 
      LEFT JOIN user_teams ut ON u.id = ut.user_id
      LEFT JOIN teams t ON ut.team_id = t.id AND t.deleted_at IS NULL
      WHERE u.email = $1
      GROUP BY u.id
    `,
      [email]
    );
    const user = userResult.rows[0];

    if (!user) {
      logger.warn(`Login failed - user not found: ${email}`);
      await logActivity(null, `Gagal Login (User Not Found: ${email})`, "Keamanan", "Gagal", req.ip);
      return res.status(401).json({ error: "Invalid credentials" });
    }

    if (user.role === 'admin' && (!user.teams || user.teams.length === 0)) {
      const allTeamsRes = await pool.query("SELECT id, name FROM teams WHERE deleted_at IS NULL ORDER BY id ASC");
      user.teams = allTeamsRes.rows;
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      logger.warn(`Login failed - invalid password for: ${email}`);
      await logActivity(user.id, "Gagal Login (Password Salah)", "Keamanan", "Gagal", req.ip);
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // Check if account is suspended
    if (user.is_active === false) {
      logger.warn(`Login failed - account suspended for: ${email}`);
      await logActivity(user.id, "Gagal Login (Akun Dinonaktifkan)", "Keamanan", "Gagal", req.ip);
      return res.status(403).json({ error: "Akun Anda telah dinonaktifkan. Silakan hubungi Administrator sistem." });
    }

    // Generate JWT token with secure configuration bound to current server boot
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        teams: user.teams,
        bootId: SERVER_BOOT_ID,
      },
      JWT_SECRET,
      { 
        expiresIn: process.env.JWT_EXPIRATION || "24h",
        issuer: 'athlete-monitoring-system',
        audience: 'athlete-monitoring-users'
      }
    );

    logger.info(`Login successful for: ${email}`);
    await logActivity(user.id, "Login Berhasil", "Aktivitas", "Berhasil", req.ip);

    res.json({
      token,
      bootId: SERVER_BOOT_ID,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        teams: user.teams,
        theme: user.theme,
        requires_password_change: user.requires_password_change,
      },
    });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({ error: "Login failed" });
  }
});

// Register (Admin only)
router.post("/register", authenticateToken, authorizeRole("admin"), validateRegister, async (req, res) => {
  try {
    const { name, email, password, role, teamId } = req.body;

    logger.info(`Registration attempt for email: ${email}`);

    // Check if email already exists
    const existingUserResult = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );
    const existingUser = existingUserResult.rows[0];

    if (existingUser) {
      logger.warn(`Registration failed - email already exists: ${email}`);
      return res.status(400).json({ error: "Email already registered" });
    }

    // Hash password with configurable rounds
    const bcryptRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(password, bcryptRounds);

    // Insert user
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role, team_id) 
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [name, email, hashedPassword, role, teamId]
    );

    const newUserId = result.rows[0].id;

    logger.info(`User registered successfully: ${email} (ID: ${newUserId})`);

    res.status(201).json({
      message: "User registered successfully",
      userId: newUserId,
    });
  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({ error: "Registration failed" });
  }
});

// Verifikasi Master Recovery Key
router.post("/verify-recovery-key", async (req, res) => {
  try {
    const { email, recoveryKey } = req.body;

    if (!email || !recoveryKey) {
      return res.status(400).json({ error: "Email dan Master Recovery Key wajib diisi." });
    }

    const expectedKey = ADMIN_RECOVERY_KEY || "AMS-MASTER-RECOVERY-2026";
    if (recoveryKey.trim() !== expectedKey.trim()) {
      logger.warn(`Recovery key verification failed - invalid key attempted for email: ${email}`);
      await logActivity(null, `Percobaan Verifikasi Master Recovery Key Gagal (${email})`, "Keamanan", "Gagal", req.ip);
      return res.status(401).json({ error: "Master Recovery Key tidak valid atau salah." });
    }

    const userResult = await pool.query(
      "SELECT id, name, role, email FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL",
      [email.trim()]
    );

    if (userResult.rows.length === 0) {
      logger.warn(`Recovery key verification failed - user not found: ${email}`);
      return res.status(404).json({ error: "Akun Administrator dengan email ini tidak ditemukan." });
    }

    const user = userResult.rows[0];

    if (user.role !== "admin") {
      logger.warn(`Recovery key verification denied - non-admin role attempted: ${email} (${user.role})`);
      await logActivity(user.id, `Verifikasi Master Key Ditolak - Bukan Akun Admin (${email})`, "Keamanan", "Gagal", req.ip);
      return res.status(403).json({ error: "Fitur pemulihan darurat ini khusus untuk akun berwenang Administrator." });
    }

    // Temporary signed token for resetting password within 15 minutes
    const resetToken = jwt.sign(
      { id: user.id, email: user.email, role: user.role, type: "recovery" },
      JWT_SECRET,
      { expiresIn: "15m" }
    );

    res.json({
      success: true,
      message: "Master Recovery Key berhasil diverifikasi.",
      adminName: user.name,
      resetToken
    });
  } catch (error) {
    logger.error("Verify recovery key error:", error);
    res.status(500).json({ error: "Gagal memverifikasi Master Recovery Key." });
  }
});

// Emergency Admin Password Reset via Master Recovery Key
router.post("/emergency-reset", async (req, res) => {
  try {
    const { email, recoveryKey, newPassword, resetToken } = req.body;

    if (!newPassword) {
      return res.status(400).json({ error: "Kata sandi baru wajib diisi." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "Kata sandi baru minimal harus 6 karakter." });
    }

    let targetUserId = null;
    let targetUserEmail = email;

    // Option A: Verified via resetToken from verify-recovery-key step
    if (resetToken) {
      try {
        const decoded = jwt.verify(resetToken, JWT_SECRET);
        if (decoded.type !== "recovery" || decoded.role !== "admin") {
          return res.status(401).json({ error: "Token pemulihan tidak valid atau kadaluarsa." });
        }
        targetUserId = decoded.id;
        targetUserEmail = decoded.email;
      } catch (tokenErr) {
        return res.status(401).json({ error: "Token pemulihan kadaluarsa. Silakan verifikasi ulang Master Key." });
      }
    } else {
      // Option B: Direct validation with email + recoveryKey
      if (!email || !recoveryKey) {
        return res.status(400).json({ error: "Email dan Master Recovery Key wajib disertakan." });
      }

      const expectedKey = ADMIN_RECOVERY_KEY || "AMS-MASTER-RECOVERY-2026";
      if (recoveryKey.trim() !== expectedKey.trim()) {
        logger.warn(`Emergency reset failed - invalid recovery key attempted for email: ${email}`);
        await logActivity(null, `Percobaan Gagal Master Recovery Key (${email})`, "Keamanan", "Gagal", req.ip);
        return res.status(401).json({ error: "Master Recovery Key tidak valid atau salah." });
      }

      const userResult = await pool.query(
        "SELECT id, name, role, email FROM users WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL",
        [email.trim()]
      );

      if (userResult.rows.length === 0) {
        return res.status(404).json({ error: "Akun Administrator dengan email ini tidak ditemukan." });
      }

      const user = userResult.rows[0];
      if (user.role !== "admin") {
        return res.status(403).json({ error: "Fitur pemulihan darurat ini khusus untuk akun berwenang Administrator." });
      }

      targetUserId = user.id;
      targetUserEmail = user.email;
    }

    // Hash new password
    const bcryptRounds = BCRYPT_ROUNDS || 12;
    const hashedPassword = await bcrypt.hash(newPassword, bcryptRounds);

    // Update password and ensure requires_password_change is FALSE
    const updatedUserResult = await pool.query(
      "UPDATE users SET password = $1, requires_password_change = FALSE, last_active = NOW() WHERE id = $2 RETURNING id, name, email, role, theme",
      [hashedPassword, targetUserId]
    );

    const user = updatedUserResult.rows[0];

    // Log the successful password recovery
    await logActivity(user.id, `Akun Administrator (${user.email}) berhasil memperbarui kata sandi via Master Recovery Key`, "Keamanan", "Berhasil", req.ip);
    logger.info(`Emergency admin reset successful for: ${user.email}`);

    // Generate immediate login JWT token bound to current server boot
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, bootId: SERVER_BOOT_ID },
      JWT_SECRET,
      {
        expiresIn: "24h",
        issuer: 'athlete-monitoring-system',
        audience: 'athlete-monitoring-users'
      }
    );

    // Fetch team info
    const teamResult = await pool.query(
      `SELECT COALESCE(
        json_agg(json_build_object('id', t.id, 'name', t.name)) FILTER (WHERE t.id IS NOT NULL), 
        '[]'
      ) as teams
      FROM user_teams ut
      LEFT JOIN teams t ON ut.team_id = t.id 
      WHERE ut.user_id = $1`,
      [user.id]
    );

    res.json({
      message: "Kata sandi Administrator berhasil diperbarui! Mengalihkan langsung ke Dashboard...",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        teams: teamResult.rows[0]?.teams || [],
        theme: user.theme || "light",
        requires_password_change: false,
      }
    });
  } catch (error) {
    logger.error("Emergency reset error:", error);
    res.status(500).json({ error: "Gagal memproses pemulihan kata sandi." });
  }
});

// Change Password Route (Forced for temp passwords)
router.post("/change-password", authenticateToken, async (req, res) => {
  try {
    const { newPassword } = req.body;
    
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const bcryptRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
    const hashedPassword = await bcrypt.hash(newPassword, bcryptRounds);

    await pool.query(
      "UPDATE users SET password = $1, requires_password_change = FALSE WHERE id = $2",
      [hashedPassword, req.user.id]
    );

    if (req.user && req.user.id) {
      await logActivity(req.user.id, "Berhasil mengganti kata sandi wajib", "Keamanan", "Berhasil", req.ip);
    }

    res.json({ message: "Password updated successfully" });
  } catch (error) {
    logger.error("Change password error:", error);
    res.status(500).json({ error: "Failed to change password" });
  }
});

// Update Profile
router.put("/profile", authenticateToken, async (req, res) => {
  try {
    const { name, photo_url, theme } = req.body;
    
    const updates = [];
    const values = [];

    if (name !== undefined) {
      updates.push(`name = $${updates.length + 1}`);
      values.push(name);
    }
    if (photo_url !== undefined) {
      updates.push(`photo_url = $${updates.length + 1}`);
      values.push(photo_url);
    }
    if (theme !== undefined) {
      updates.push(`theme = $${updates.length + 1}`);
      values.push(theme);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No fields to update" });
    }

    values.push(req.user.id);

    const result = await pool.query(
      `UPDATE users SET ${updates.join(", ")} WHERE id = $${values.length} RETURNING *`,
      values
    );

    const updatedUser = result.rows[0];
    delete updatedUser.password; // Don't return password

    // Fetch teams
    const teamResult = await pool.query(
      `
      SELECT COALESCE(
        json_agg(json_build_object('id', t.id, 'name', t.name)) FILTER (WHERE t.id IS NOT NULL), 
        '[]'
      ) as teams
      FROM user_teams ut
      LEFT JOIN teams t ON ut.team_id = t.id 
      WHERE ut.user_id = $1
    `,
      [req.user.id]
    );
    updatedUser.teams = teamResult.rows[0].teams;

    res.json({ message: "Profile updated successfully", user: updatedUser });
  } catch (error) {
    logger.error("Profile update error:", error);
    res.status(500).json({ error: "Failed to update profile" });
  }
});

// Get current authenticated user profile & teams
router.get("/me", authenticateToken, async (req, res) => {
  try {
    const userResult = await pool.query(
      `
      SELECT u.id, u.name, u.email, u.role, u.photo_url, u.theme, u.requires_password_change,
        COALESCE(
          json_agg(
            json_build_object('id', t.id, 'name', t.name)
            ORDER BY t.id ASC
          ) FILTER (WHERE t.id IS NOT NULL), 
          '[]'
        ) as teams
      FROM users u 
      LEFT JOIN user_teams ut ON u.id = ut.user_id
      LEFT JOIN teams t ON ut.team_id = t.id AND t.deleted_at IS NULL
      WHERE u.id = $1
      GROUP BY u.id
    `,
      [req.user.id]
    );
    const user = userResult.rows[0];
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    if (user.role === 'admin' && (!user.teams || user.teams.length === 0)) {
      const allTeamsRes = await pool.query("SELECT id, name FROM teams WHERE deleted_at IS NULL ORDER BY id ASC");
      user.teams = allTeamsRes.rows;
    }
    res.json({ user, bootId: SERVER_BOOT_ID });
  } catch (error) {
    logger.error("Get /me error:", error);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

module.exports = router;
