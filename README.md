# Node.js E‑Commerce Backend

> A starter project implementing user auth (JWT), product CRUD (admin only), shopping cart, and order flow using **Express** and **Sequelize** (SQL). This README also includes optional notes for using **Mongoose** if you prefer MongoDB.

---

## Features

* User registration & login (JSON Web Tokens)
* Password hashing with `bcrypt`
* Forgot-password / Reset-password flow (JWT reset link)
* Sequelize models: **User**, **Product**, **Order**, **OrderItem**
* Product CRUD (admin only)
* Shopping cart endpoints (add/update/delete items)
* Create orders and view order history
* Basic role-based access control (admin vs user)

---

## Tech Stack

* Node.js + Express
* Sequelize (ORM) — MySQL / PostgreSQL / SQLite supported
* JSON Web Tokens (`jsonwebtoken`) for auth
* `bcrypt` for password hashing
* `dotenv` for environment variables

> Optional: `mongoose` (if you prefer a MongoDB backend). This README focuses on Sequelize (SQL). If you want a Mongoose version, see the **Optional: MongoDB (Mongoose)** section below.

---

## Prerequisites

* Node 18+ (or an active LTS)
* npm or yarn
* A SQL database (MySQL / PostgreSQL). You can also use SQLite for quick development.

---

## Quick Start (recommended: Sequelize + MySQL)

1. Create project directory and initialize project:

```bash
mkdir ecommerce-backend
cd ecommerce-backend
npm init -y
```

2. Install dependencies:

```bash
npm install express sequelize sequelize-cli mysql2 jsonwebtoken bcrypt dotenv cors express-validator morgan
npm install --save-dev nodemon
```

> If you want MongoDB instead, also install: `npm install mongoose`

3. Create a minimal folder structure:

```
/ecommerce-backend
  /src
    /config
    /models
    /routes
    /controllers
    /middleware
    /utils
  .env
  server.js
  package.json
```

4. Example `.env` (create at project root):

```
PORT=5000
JWT_SECRET=your_very_secret_key
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:3000
DB_DIALECT=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASS=your_db_password
DB_NAME=ecommerce_db
```

5. `server.js` (bootstrapping, simple):

```js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { sequelize } = require('./src/models'); // index exports sequelize

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// import routes (example)
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/products', require('./src/routes/products'));
app.use('/api/cart', require('./src/routes/cart'));
app.use('/api/orders', require('./src/routes/orders'));

const PORT = process.env.PORT || 5000;
(async () => {
  try {
    await sequelize.authenticate();
    await sequelize.sync({ alter: true }); // use migrations in production
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (err) {
    console.error('Unable to connect to DB:', err);
  }
})();
```

---

## Sequelize Models (examples)

Put these in `src/models` and export them via `src/models/index.js`.

### `src/models/user.js`

```js
const { DataTypes } = require('sequelize');
const bcrypt = require('bcrypt');

module.exports = (sequelize) => {
  const User = sequelize.define('User', {
    username: { type: DataTypes.STRING, allowNull: false, unique: true },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'user' }
  });

  // Hash password before create / update
  User.beforeCreate(async (user) => {
    user.password = await bcrypt.hash(user.password, 10);
  });
  User.beforeUpdate(async (user) => {
    if (user.changed('password')) {
      user.password = await bcrypt.hash(user.password, 10);
    }
  });

  User.prototype.comparePassword = function (plain) {
    return bcrypt.compare(plain, this.password);
  };

  return User;
};
```

### `src/models/product.js`

```js
const { DataTypes } = require('sequelize');
module.exports = (sequelize) => {
  const Product = sequelize.define('Product', {
    name: { type: DataTypes.STRING, allowNull: false },
    description: { type: DataTypes.TEXT },
    price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    stock: { type: DataTypes.INTEGER, defaultValue: 0 },
    category: { type: DataTypes.STRING },
    image_url: { type: DataTypes.STRING }
  });
  return Product;
};
```

### `src/models/order.js` and `src/models/orderItem.js`

```js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Order = sequelize.define('Order', {
    total_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    status: { type: DataTypes.ENUM('pending', 'paid', 'shipped', 'cancelled'), defaultValue: 'pending' }
  });

  const OrderItem = sequelize.define('OrderItem', {
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    price: { type: DataTypes.DECIMAL(10, 2), allowNull: false }
  });

  // associations declared in models/index.js
  return { Order, OrderItem };
};
```

### Associations (in `src/models/index.js`)

```js
const { Sequelize } = require('sequelize');
const env = process.env;
const sequelize = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASS, {
  host: env.DB_HOST,
  dialect: env.DB_DIALECT || 'mysql'
});

const User = require('./user')(sequelize);
const Product = require('./product')(sequelize);
const orderModels = require('./order')(sequelize);
const Order = orderModels.Order;
const OrderItem = orderModels.OrderItem;

// relations
User.hasMany(Order);
Order.belongsTo(User);

Order.belongsToMany(Product, { through: OrderItem });
Product.belongsToMany(Order, { through: OrderItem });

module.exports = { sequelize, User, Product, Order, OrderItem };
```

---

## Auth routes (high-level)

Create `src/routes/auth.js` with routes for `/register`, `/login`, `/forgot-password`, and `/reset-password/:token`.

**Key points**:

* `register` → create user, return JWT
* `login` → verify password, return JWT
* `forgot-password` → generate short-lived JWT (e.g. 15m) and return a link to the frontend: `${FRONTEND_URL}/reset-password/${token}`. In production, send via email (nodemailer).
* `reset-password/:token` → verify token, set new password, save user

> Sample security: use short expiry tokens for reset, and optionally store a hashed reset token in DB to allow revocation / one-time use.

---

## Product routes (admin only)

* `GET /api/products` — list products
* `GET /api/products/:id` — get product
* `POST /api/products` — create product (admin)
* `PUT /api/products/:id` — update (admin)
* `DELETE /api/products/:id` — delete (admin)

Protect the admin routes using middleware that verifies JWT and checks `req.user.role === 'admin'`.

---

## Cart endpoints (simplest server-side approach)

Because we have no persistent cart model above, you can implement a simple server-side cart per user via an `Cart` model or store the cart client-side and send it as part of order creation.

**Example endpoints** (if storing cart on server):

* `GET /api/cart` — get current user cart
* `POST /api/cart` — add item `{ productId, quantity }`
* `PUT /api/cart/:productId` — update quantity
* `DELETE /api/cart/:productId` — remove item

Alternatively, keep cart in frontend localStorage and on checkout send the cart contents to `POST /api/orders`.

---

## Orders

* `POST /api/orders` — create an order from cart / items list (authenticated). Decrease product stock on successful order.
* `GET /api/orders` — list orders for admin (all) or for user (their orders)
* `GET /api/orders/:id` — order details (admin or owner)

Order creation flow:

1. Validate product availability
2. Calculate total
3. Create Order and OrderItems in a transaction
4. Decrement product stock
5. Return order confirmation

---

## Testing (Postman / cURL examples)

**Register**

```bash
curl -X POST http://localhost:5000/api/auth/register \
 -H "Content-Type: application/json" \
 -d '{"username":"sam","email":"sam@example.com","password":"123456"}'
```

**Login**

```bash
curl -X POST http://localhost:5000/api/auth/login \
 -H "Content-Type: application/json" \
 -d '{"email":"sam@example.com","password":"123456"}'
```

**Forgot password (returns reset link for dev)**

```bash
curl -X POST http://localhost:5000/api/auth/forgot-password \
 -H "Content-Type: application/json" \
 -d '{"email":"sam@example.com"}'
```

**Reset password** (replace TOKEN)

```bash
curl -X POST http://localhost:5000/api/auth/reset-password/TOKEN \
 -H "Content-Type: application/json" \
 -d '{"password":"newpass123"}'
```

**Create product (admin)**

```bash
curl -X POST http://localhost:5000/api/products \
 -H "Authorization: Bearer <ADMIN_TOKEN>" \
 -H "Content-Type: application/json" \
 -d '{"name":"TV","price":399.99,"stock":10}'
```

---

## Scripts (package.json)

```json
"scripts": {
  "start": "node server.js",
  "dev": "nodemon server.js"
}
```

---

## Seed an admin user (quick)

Add a small script or run in REPL to create an admin user. Example:

```js
const { User } = require('./src/models');
(async () => {
  await User.create({ username: 'admin', email: 'admin@example.com', password: 'admin123', role: 'admin' });
  console.log('Admin created');
})();
```

---

## Optional: MongoDB (Mongoose)

If you prefer MongoDB, replace Sequelize with Mongoose. Key changes:

* Replace Sequelize models with `mongoose.Schema` and `mongoose.model`.
* Use Mongoose connection string in `.env`.
* Most route logic (auth, cart, orders) stays similar — only DB queries change.

---

## Security & Production Notes

* Use HTTPS in production and strong `JWT_SECRET`.
* Consider refresh tokens / access token rotation for long sessions.
* Use migrations instead of `sequelize.sync({ alter: true })` for production.
* Validate and sanitize incoming data (e.g. `express-validator`).
* Implement rate limiting and email confirmation if needed.

---

## What I can provide next

* Full sample implementation of the routes (`auth`, `products`, `cart`, `orders`) using Sequelize and Express.
* A simple frontend example (React) for forgot/reset password integrated with the backend.
* DB migration files or a quick `sqlite`-based development config.

Tell me which one you want me to generate next and I will add it into this project.

---

\*\*Licens
