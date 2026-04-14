const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");

// Generate JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || "7d",
  });
};

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public (first-time) or Admin
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, department } = req.body;

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return res.status(400).json({ success: false, message: "Email already registered." });
  }

  const defaultPassword = process.env.DEFAULT_USER_PASSWORD || "Welcome@123";
  const rawPassword = String(password || "").trim() || defaultPassword;

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(rawPassword, salt);

  const user = await prisma.user.create({
    data: { 
      name, 
      email, 
      password: hashedPassword, 
      role: role || "team_member",
      department: department || null
    }
  });

  const token = generateToken(user.id);

  res.status(201).json({
    success: true,
    token,
    user: {
      _id: user.id, // Keeping _id for frontend compatibility
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
    },
    temporaryPassword: password ? null : rawPassword,
  });
});

// @desc    Login
// @route   POST /api/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: "Please provide email and password." });
  }

  const user = await prisma.user.findUnique({ where: { email } });
  
  if (!user) {
    return res.status(401).json({ success: false, message: "Invalid credentials." });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  
  if (!isMatch) {
    return res.status(401).json({ success: false, message: "Invalid credentials." });
  }

  if (!user.isActive) {
    return res.status(403).json({ success: false, message: "Account is deactivated." });
  }

  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLogin: new Date() }
  });

  const token = generateToken(user.id);

  res.status(200).json({
    success: true,
    token,
    user: {
      _id: user.id, // Keeping _id for frontend compatibility
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      lastLogin: new Date(),
    },
  });
});

// @desc    Get current logged-in user
// @route   GET /api/auth/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  // Assuming req.user._id is now a string from the auth middleware
  const userId = req.user._id || req.user.id;
  
  const user = await prisma.user.findUnique({ 
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatar: true,
      department: true,
      isActive: true,
      lastLogin: true,
      createdAt: true,
      updatedAt: true
    }
  });

  res.status(200).json({ success: true, user: { ...user, _id: user.id } }); // Polyfill _id for frontend
});

// @desc    Update password
// @route   PUT /api/auth/update-password
// @access  Private
const updatePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user._id || req.user.id;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  
  const isMatch = await bcrypt.compare(currentPassword, user.password);

  if (!isMatch) {
    return res.status(401).json({ success: false, message: "Current password is incorrect." });
  }

  const salt = await bcrypt.genSalt(12);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  await prisma.user.update({
    where: { id: userId },
    data: { password: hashedPassword }
  });

  const token = generateToken(user.id);
  res.status(200).json({ success: true, token, message: "Password updated successfully." });
});

module.exports = { register, login, getMe, updatePassword };
