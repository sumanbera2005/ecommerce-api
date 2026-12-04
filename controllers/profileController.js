const User = require('../models/User');

// GET /api/profile
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/profile
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      const error = new Error('User not found.');
      error.statusCode = 404;
      return next(error);
    }

    // Check for duplicate email if the user is changing it
    if (email && email.toLowerCase().trim() !== user.email) {
      const existingUser = await User.findOne({
        email: email.toLowerCase().trim(),
      });
      if (existingUser) {
        const error = new Error('Email is already in use by another account.');
        error.statusCode = 409;
        return next(error);
      }
      user.email = email;
    }

    if (name !== undefined) user.name = name;
    if (password !== undefined) {
      if (password.length < 6) {
        const error = new Error('Password must be at least 6 characters.');
        error.statusCode = 400;
        return next(error);
      }
      user.password = password; // Pre-save hook hashes this automatically
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
      },
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/profile/image
exports.uploadProfileImage = async (req, res, next) => {
  try {
    if (!req.file) {
      const error = new Error('Please upload an image file.');
      error.statusCode = 400;
      return next(error);
    }

    const imagePath = `/uploads/${req.file.filename}`;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { profileImage: imagePath },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Profile image uploaded successfully.',
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
      },
    });
  } catch (error) {
    next(error);
  }
};