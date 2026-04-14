const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");
const { logAudit } = require("../utils/audit");

// @desc    Get all users
// @route   GET /api/users
// @access  Admin
const getUsers = asyncHandler(async (req, res) => {
  const { role, isActive, search } = req.query;

  let where = {};
  if (role) where.role = role;
  if (isActive !== undefined) where.isActive = isActive === "true";
  if (search) {
    where.name = { contains: search };
  }

  const usersQuery = await prisma.user.findMany({
    where,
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
    },
    orderBy: { createdAt: "desc" },
  });

  const users = usersQuery.map(u => ({ ...u, _id: u.id })); // For frontend compatibility

  res.status(200).json({ success: true, count: users.length, users });
});

// @desc    Get single user
// @route   GET /api/users/:id
// @access  Admin
const getUser = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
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

  if (!user) {
    return res.status(404).json({ success: false, message: "User not found." });
  }

  user._id = user.id;
  res.status(200).json({ success: true, user });
});

// @desc    Update user profile or admin-managed user details
// @route   PUT /api/users/:id
// @access  Private
const updateUser = asyncHandler(async (req, res) => {
  const requesterId = req.user._id || req.user.id;
  const userId = req.user._id || req.user.id;
  const isAdmin = ["manager", "lead"].includes(req.user.role);
  const isSelf = requesterId === req.params.id;

  if (!isAdmin && !isSelf) {
    return res.status(403).json({ success: false, message: "Not authorized to update this user." });
  }

  const { name, email, role, isActive, password, department } = req.body;

  const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ success: false, message: "User not found." });
  }

  if (isSelf && (role !== undefined || isActive !== undefined)) {
    return res.status(403).json({ success: false, message: "You cannot change your role or status." });
  }

  const data = {};
  if (name !== undefined) data.name = name;
  if (email !== undefined) data.email = email;
  if (isAdmin) {
    if (role !== undefined) data.role = role;
    if (isActive !== undefined) data.isActive = isActive;
    if (department !== undefined) data.department = department;
  }

  if (password) {
    const bcrypt = require("bcryptjs");
    const salt = await bcrypt.genSalt(12);
    data.password = await bcrypt.hash(String(password), salt);
  }

  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data,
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

    user._id = user.id;
    const updatedUser = await prisma.user.findUnique({ where: { id: req.params.id } });
    await logAudit({
      entityType: "user",
      entityId: req.params.id,
      action: "update",
      beforeData: existing,
      afterData: updatedUser,
      userId,
    });
    res.status(200).json({ success: true, user });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ success: false, message: "Email already in use." });
    }
    if (error.code === 'P2025') {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    throw error;
  }
});

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Admin
const deleteUser = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  try {
    // Soft delete — deactivate instead of hard delete
    const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
    await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: false }
    });

    const updatedUser = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (existing) {
      await logAudit({
        entityType: "user",
        entityId: req.params.id,
        action: "update",
        beforeData: existing,
        afterData: updatedUser,
        userId,
      });
    }

    res.status(200).json({ success: true, message: "User deactivated successfully." });
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    throw error;
  }
});

// @desc    Get all team members (for assignment dropdowns)
// @route   GET /api/users/pes
// @access  Private
const getPEs = asyncHandler(async (req, res) => {
  const pesQuery = await prisma.user.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      email: true,
      department: true
    },
    orderBy: { name: "asc" }
  });

  const pes = pesQuery.map(pe => ({ ...pe, _id: pe.id }));

  res.status(200).json({ success: true, count: pes.length, pes });
});

module.exports = { getUsers, getUser, updateUser, deleteUser, getPEs };
