const prisma = require("../config/db");
const { asyncHandler } = require("../middleware/errorHandler");

const parseBool = (value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value.toLowerCase() === "true";
  return Boolean(value);
};

const mapVendorForFrontend = (vendor) => ({
  ...vendor,
  _id: vendor.id,
  project: vendor.project ? { ...vendor.project, _id: vendor.project.id } : vendor.projectId,
  createdBy: vendor.createdBy ? { ...vendor.createdBy, _id: vendor.createdBy.id } : vendor.createdById,
});

// @desc    Get all vendors
// @route   GET /api/vendors
// @access  Private
const getVendors = asyncHandler(async (req, res) => {
  const { project, status, vendorType, search } = req.query;
  const where = {};

  if (project) where.projectId = project;
  if (status) where.status = status;
  if (vendorType) where.vendorType = vendorType;
  if (search) where.vendorName = { contains: search };

  const vendorsQuery = await prisma.vendor.findMany({
    where,
    include: {
      project: { select: { id: true, name: true, color: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const vendors = vendorsQuery.map(mapVendorForFrontend);
  res.status(200).json({ success: true, count: vendors.length, vendors });
});

// @desc    Get a single vendor
// @route   GET /api/vendors/:id
// @access  Private
const getVendor = asyncHandler(async (req, res) => {
  const vendor = await prisma.vendor.findUnique({
    where: { id: req.params.id },
    include: {
      project: { select: { id: true, name: true, color: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  if (!vendor) {
    return res.status(404).json({ success: false, message: "Vendor not found." });
  }

  res.status(200).json({ success: true, vendor: mapVendorForFrontend(vendor) });
});

// @desc    Create vendor
// @route   POST /api/vendors
// @access  Private
const createVendor = asyncHandler(async (req, res) => {
  const userId = req.user._id || req.user.id;
  const {
    vendorName,
    promptCreated,
    status,
    notes,
    vendorType,
    country,
    completedDate,
    projectId,
  } = req.body;

  if (!vendorName || !projectId) {
    return res.status(400).json({ success: false, message: "Vendor name and project are required." });
  }

  const vendor = await prisma.vendor.create({
    data: {
      vendorName,
      promptCreated: parseBool(promptCreated),
      status: status || "pending",
      notes,
      vendorType,
      country,
      completedDate: completedDate ? new Date(completedDate) : undefined,
      projectId,
      createdById: userId,
    },
    include: {
      project: { select: { id: true, name: true, color: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  res.status(201).json({ success: true, vendor: mapVendorForFrontend(vendor) });
});

// @desc    Update vendor
// @route   PUT /api/vendors/:id
// @access  Private
const updateVendor = asyncHandler(async (req, res) => {
  const {
    vendorName,
    promptCreated,
    status,
    notes,
    vendorType,
    country,
    completedDate,
    projectId,
  } = req.body;

  const vendor = await prisma.vendor.update({
    where: { id: req.params.id },
    data: {
      ...(vendorName !== undefined ? { vendorName } : {}),
      ...(promptCreated !== undefined ? { promptCreated: parseBool(promptCreated) } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(vendorType !== undefined ? { vendorType } : {}),
      ...(country !== undefined ? { country } : {}),
      ...(completedDate !== undefined ? { completedDate: completedDate ? new Date(completedDate) : null } : {}),
      ...(projectId !== undefined ? { projectId } : {}),
    },
    include: {
      project: { select: { id: true, name: true, color: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  res.status(200).json({ success: true, vendor: mapVendorForFrontend(vendor) });
});

// @desc    Delete vendor
// @route   DELETE /api/vendors/:id
// @access  Admin
const deleteVendor = asyncHandler(async (req, res) => {
  await prisma.vendor.delete({ where: { id: req.params.id } });
  res.status(200).json({ success: true, message: "Vendor deleted successfully." });
});

module.exports = {
  getVendors,
  getVendor,
  createVendor,
  updateVendor,
  deleteVendor,
};
