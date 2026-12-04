const express = require('express');
const path = require('path');
const multer = require('multer');
const router = express.Router();

const protect = require('../middleware/authMiddleware');
const {
  getProfile,
  updateProfile,
  uploadProfileImage,
} = require('../controllers/profileController');

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `profile-${req.user._id}-${uniqueSuffix}${ext}`);
  },
});

// Validate image file type
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|webp/;
  const extValid = allowedTypes.test(
    path.extname(file.originalname).toLowerCase()
  );
  const mimeValid = allowedTypes.test(file.mimetype);

  if (extValid && mimeValid) {
    cb(null, true);
  } else {
    const error = new Error('Only image files (jpeg, jpg, png, webp) are allowed.');
    error.statusCode = 400;
    cb(error, false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max
});

router.get('/', protect, getProfile);
router.put('/', protect, updateProfile);
router.post('/image', protect, upload.single('image'), uploadProfileImage);

module.exports = router;