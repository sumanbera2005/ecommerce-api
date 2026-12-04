# E-Commerce REST API

A production-style RESTful API for an e-commerce backend built with **Node.js**, **Express**, and **MongoDB (Mongoose)** following the **MVC** architecture. It includes JWT authentication, bcrypt password hashing, Role-Based Access Control (RBAC), Multer profile image uploads, advanced product listing (pagination, filtering, searching, sorting), stock-validated order placement, and centralized error handling.

---

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB & Mongoose
- **Authentication:** JSON Web Tokens (`jsonwebtoken`) & `bcryptjs`
- **File Uploads:** Multer
- **Environment Config:** `dotenv`
- **Dev Tooling:** `nodemon`

---

## Project Structure

```text
ecommerce-api/
├── config/
│   └── db.js
├── controllers/
│   ├── authController.js
│   ├── orderController.js
│   ├── productController.js
│   └── profileController.js
├── middleware/
│   ├── authMiddleware.js
│   ├── errorMiddleware.js
│   └── roleMiddleware.js
├── models/
│   ├── Order.js
│   ├── Product.js
│   └── User.js
├── routes/
│   ├── authRoutes.js
│   ├── orderRoutes.js
│   ├── productRoutes.js
│   └── profileRoutes.js
├── uploads/
├── .env
├── .gitignore
├── app.js
├── package.json
├── README.md
└── server.js
```

---

## Setup & Installation

### 1. Prerequisites
- Node.js (v18+ recommended)
- MongoDB (local instance or MongoDB Atlas)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/ecommerce_db
JWT_SECRET=your_super_secret_jwt_key_change_this
JWT_EXPIRES_IN=7d
```

### 4. Run the Server
- **Development (with auto-reload):**
  ```bash
  npm run dev
  ```
- **Production:**
  ```bash
  npm start
  ```

The API will be available at `http://localhost:5000`.

---

## Role-Based Access Control (RBAC)

| Role | Permissions |
| :--- | :--- |
| **admin** | Full product management (Create, Read, Update, Delete), manage own profile, place & view own orders |
| **staff** | Create, Read, and Update products (cannot Delete), manage own profile, place & view own orders |
| **customer** | View products, manage own profile, place & view own orders |

- Missing or invalid JWT returns **`401 Unauthorized`**.
- Authenticated user without required role returns **`403 Forbidden`**.

---

## API Documentation

All protected endpoints require the following HTTP header:
```http
Authorization: Bearer <your_jwt_token>
```

### 1. Authentication

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user (`role` defaults to `customer`) |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive a JWT |
| `POST` | `/api/auth/logout` | Authenticated | Log out the current user |

**Register Request Body:**
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "password123",
  "role": "customer"
}
```

**Login Request Body:**
```json
{
  "email": "jane@example.com",
  "password": "password123"
}
```

---

### 2. Profile & File Upload

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/profile` | Authenticated | Get the current user's profile |
| `PUT` | `/api/profile` | Authenticated | Update current user's `name`, `email`, or `password` |
| `POST` | `/api/profile/image` | Authenticated | Upload a profile image (`form-data`, key: `image`) |

- Allowed image formats: `jpeg`, `jpg`, `png`, `webp` (max size: `2MB`).
- Uploaded files are stored in `/uploads` and served at `GET /uploads/<filename>`.

---

### 3. Products

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Public | List products with pagination, filtering, search, and sorting |
| `GET` | `/api/products/:id` | Public | Get a single product by ID |
| `POST` | `/api/products` | Admin, Staff | Create a new product |
| `PUT` | `/api/products/:id` | Admin, Staff | Update an existing product |
| `DELETE` | `/api/products/:id` | Admin | Delete a product |

**Create/Update Product Body:**
```json
{
  "name": "Wireless Headphones",
  "category": "Electronics",
  "price": 2499,
  "sku": "ELEC-WH-001",
  "description": "Noise-cancelling over-ear headphones.",
  "discount": 200,
  "quantity": 25
}
```

**Query Parameters for `GET /api/products`:**
- `page` — Page number (default: `1`)
- `limit` — Items per page (default: `10`, max: `100`)
- `category` — Exact case-insensitive category filter
- `minPrice` / `maxPrice` — Numeric price range filters
- `search` — Case-insensitive search across `name` and `category`
- `sortBy` — Allow-listed fields: `name`, `category`, `price`, `discount`, `quantity`, `createdAt`
- `order` — `asc` or `desc` (default: `desc`)

**Example Request:**
```http
GET /api/products?page=1&limit=5&category=Electronics&minPrice=500&maxPrice=5000&search=phone&sortBy=price&order=asc
```

**Example Response:**
```json
{
  "success": true,
  "pagination": {
    "currentPage": 1,
    "limit": 5,
    "total": 12,
    "totalPages": 3,
    "hasNextPage": true,
    "hasPreviousPage": false
  },
  "data": []
}
```

---

### 4. Orders

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders` | Authenticated | Place a new order (validates stock & calculates total server-side) |
| `GET` | `/api/orders` | Authenticated | Retrieve the authenticated user's own orders |

**Place Order Request Body:**
```json
{
  "product_id": "65f1a2b3c4d5e6f7a8b9c0d1",
  "quantity": 2
}
```

- `user_id` is always extracted from the authenticated JWT.
- `total_amount` is calculated strictly on the server as `(price - discount) * quantity`.
- Product `quantity` (stock) is atomically decremented upon successful order creation.

---

## Error Handling

All errors are routed through `middleware/errorMiddleware.js` and return a consistent JSON structure:

```json
{
  "success": false,
  "message": "Descriptive error message."
}
```