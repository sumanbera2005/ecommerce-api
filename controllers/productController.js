const mongoose = require('mongoose');
const Product = require('../models/Product');

// Escape special regex characters to prevent regex injection
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/products (Public)
exports.getProducts = async (req, res, next) => {
  try {
    const {
      page = '1',
      limit = '10',
      category,
      minPrice,
      maxPrice,
      search,
      sortBy = 'createdAt',
      order = 'desc',
    } = req.query;

    // 1. Validate pagination parameters
    const parsedPage = Number(page);
    const parsedLimit = Number(limit);

    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      const error = new Error('Query parameter "page" must be a positive integer.');
      error.statusCode = 400;
      return next(error);
    }

    if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
      const error = new Error('Query parameter "limit" must be a positive integer.');
      error.statusCode = 400;
      return next(error);
    }

    const safeLimit = Math.min(parsedLimit, 100); // Enforce max 100 records per request
    const skip = (parsedPage - 1) * safeLimit;

    // 2. Build safe filter object
    const filter = {};

    if (category && category.trim() !== '') {
      filter.category = {
        $regex: `^${escapeRegex(category.trim())}$`,
        $options: 'i',
      };
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};

      if (minPrice !== undefined && minPrice !== '') {
        const parsedMin = Number(minPrice);
        if (Number.isNaN(parsedMin) || parsedMin < 0) {
          const error = new Error('Query parameter "minPrice" must be a valid non-negative number.');
          error.statusCode = 400;
          return next(error);
        }
        filter.price.$gte = parsedMin;
      }

      if (maxPrice !== undefined && maxPrice !== '') {
        const parsedMax = Number(maxPrice);
        if (Number.isNaN(parsedMax) || parsedMax < 0) {
          const error = new Error('Query parameter "maxPrice" must be a valid non-negative number.');
          error.statusCode = 400;
          return next(error);
        }
        filter.price.$lte = parsedMax;
      }

      if (
        filter.price.$gte !== undefined &&
        filter.price.$lte !== undefined &&
        filter.price.$gte > filter.price.$lte
      ) {
        const error = new Error('"minPrice" cannot be greater than "maxPrice".');
        error.statusCode = 400;
        return next(error);
      }

      if (Object.keys(filter.price).length === 0) {
        delete filter.price;
      }
    }

    if (search && search.trim() !== '') {
      const safeSearch = escapeRegex(search.trim());
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { category: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    // 3. Allow-list sort fields
    const allowedSortFields = [
      'name',
      'category',
      'price',
      'discount',
      'quantity',
      'createdAt',
    ];

    if (!allowedSortFields.includes(sortBy)) {
      const error = new Error(
        `Invalid sortBy field. Allowed fields: ${allowedSortFields.join(', ')}.`
      );
      error.statusCode = 400;
      return next(error);
    }

    const normalizedOrder = order.toLowerCase();
    if (normalizedOrder !== 'asc' && normalizedOrder !== 'desc') {
      const error = new Error('Query parameter "order" must be "asc" or "desc".');
      error.statusCode = 400;
      return next(error);
    }

    const sortOptions = { [sortBy]: normalizedOrder === 'asc' ? 1 : -1 };

    // 4. Execute count and query using the exact same filter
    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter).sort(sortOptions).skip(skip).limit(safeLimit),
    ]);

    const totalPages = Math.ceil(total / safeLimit);

    res.status(200).json({
      success: true,
      pagination: {
        currentPage: parsedPage,
        limit: safeLimit,
        total,
        totalPages,
        hasNextPage: parsedPage < totalPages,
        hasPreviousPage: parsedPage > 1 && totalPages > 0,
      },
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/products/:id (Public)
exports.getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error('Invalid product ID format.');
      error.statusCode = 400;
      return next(error);
    }

    const product = await Product.findById(id);
    if (!product) {
      const error = new Error('Product not found.');
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/products (Admin / Staff)
exports.createProduct = async (req, res, next) => {
  try {
    const { name, category, price, sku, description, discount, quantity } =
      req.body;

    const product = await Product.create({
      name,
      category,
      price,
      sku,
      description,
      discount,
      quantity,
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/products/:id (Admin / Staff)
exports.updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error('Invalid product ID format.');
      error.statusCode = 400;
      return next(error);
    }

    const allowedUpdates = [
      'name',
      'category',
      'price',
      'sku',
      'description',
      'discount',
      'quantity',
    ];
    const updates = {};

    for (const field of allowedUpdates) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      const error = new Error('No valid fields provided for update.');
      error.statusCode = 400;
      return next(error);
    }

    const product = await Product.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!product) {
      const error = new Error('Product not found.');
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({
      success: true,
      message: 'Product updated successfully.',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/products/:id (Admin only)
exports.deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error('Invalid product ID format.');
      error.statusCode = 400;
      return next(error);
    }

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      const error = new Error('Product not found.');
      error.statusCode = 404;
      return next(error);
    }

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};