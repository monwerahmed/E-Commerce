```markdown
# E-Commerce API Documentation

## Overview
Complete endpoint reference for the E-Commerce API. For system design and architecture rationale, see ARCHITECTURE.md.

## Conventions
- **Base URL:** `http://localhost:3030/api/v1`
- **Authentication:** Protected routes require a JWT in the header: `Authorization: Bearer <accessToken>`
- **Content Type:** `application/json`

## Response Envelopes

### Success (2xx):
```json
{
  "success": true,
  "statusCode": 200,
  "data": { /* payload */ },
  "message": "Human-readable success message"
}
```

### Error (4xx / 5xx):
```json
{
  "success": false,
  "message": "Human-readable error message",
  "errors": [
    { "field": "email", "message": "A valid email is required" }
  ]
}
```
*Note: The errors array populates only on 400 validation failures.*

## Pagination
List endpoints accept `page` (default 1) and `limit` (default 20, max 100) as query parameters.

```json
{
  "data": {
    "records": [],
    "pagination": { "page": 1, "limit": 20, "total": 47, "totalPages": 3 }
  }
}
```

## Common Status Codes
| Code | Meaning |
|------|---------|
| 200 | Success (Read, Update, Delete) |
| 201 | Resource Created |
| 400 | Validation failed or business rule violated |
| 401 | Missing, invalid, or expired access token |
| 402 | Payment declined |
| 403 | Authenticated, but unauthorized for this action |
| 404 | Resource not found (or doesn't belong to the user) |
| 409 | Conflict (duplicate resource, invalid state) |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |

**Security Note:** To prevent enumeration (IDOR), accessing another customer's resources (orders, cart) returns 404 Not Found instead of 403 Forbidden.

---

## 1. Auth
**Base Path:** `/auth`

### POST `/auth/register`
Creates a customer account. Public. Rate-limited (10 req/15 min).

**Body:**
```json
{
  "email": "user@example.com",      // required
  "password": "Password123",         // required, min 8 chars, 1 uppercase, 1 number
  "firstName": "John",               // required
  "lastName": "Doe",                 // required
  "phone": "+1234567890"             // optional
}
```

**Success (201):** Returns user, accessToken, refreshToken.

### POST `/auth/login`
Authenticates a user. Public. Rate-limited.

**Body:**
```json
{
  "email": "user@example.com",      // required
  "password": "Password123"          // required
}
```

**Success (200):** Returns user, accessToken, refreshToken.

### POST `/auth/refresh-token`
Exchanges a refresh token for a new access token. Public.

**Body:**
```json
{
  "refreshToken": "string"           // required
}
```

**Success (200):** Returns accessToken.

### GET `/auth/me`
Returns the current user's profile. Authenticated.

### POST `/auth/logout`
Revokes every outstanding refresh token across all devices. Authenticated.

### GET `/auth/verify-email?token=...`
Confirms an email address using the token sent at registration. Public.

### POST `/auth/resend-verification`
Issues a new verification token. Authenticated.

### POST `/auth/forgot-password`
Sends a password reset link. Public. Rate-limited.

**Body:**
```json
{
  "email": "user@example.com"       // required
}
```

### POST `/auth/reset-password`
Resets the password and revokes all active sessions. Public.

**Body:**
```json
{
  "token": "string",                 // required
  "newPassword": "NewPassword123"    // required
}
```

---

## 2. Users
**Base Path:** `/users` | **Access:** Authenticated

### GET `/users`
Requires: `USER:READ`

**Query Params:** `page`, `limit`, `userType` (CUSTOMER | STAFF)

### GET `/users/:id`
Requires: Own account or `USER:READ`

### PATCH `/users/:id`
Requires: Own account or `USER:UPDATE`

**Body:** (at least one required)
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "phone": "+1234567890"
}
```

### DELETE `/users/:id`
Soft-deletes (suspends) the account. Requires: `USER:DELETE`

---

## 3. Staff
**Base Path:** `/staff` | **Access:** Authenticated (Staff only)

### GET `/staff`
Requires: `STAFF:READ`

**Query Params:** `page`, `limit`, `department`, `roleName`

### GET `/staff/:id`
Requires: `STAFF:READ`

### POST `/staff`
Requires: `OWNER` or `ADMIN`, `STAFF:CREATE`. Requester's rank must outrank the target roleName.

**Body:**
```json
{
  "email": "staff@example.com",     // required
  "password": "Password123",         // required
  "firstName": "Jane",               // required
  "lastName": "Smith",               // required
  "roleName": "MANAGER",             // required
  "designation": "Senior Manager",
  "department": "Sales"
}
```

### PATCH `/staff/:id`
Requires: `STAFF:UPDATE`. Target and new role rank checks apply.

### DELETE `/staff/:id`
Soft-deletes the staff account. Requires: `OWNER` or `ADMIN`, `STAFF:DELETE`

---

## 4. Roles
**Base Path:** `/roles` | **Access:** Authenticated (Staff only)

### GET `/roles`
Requires: `ROLE:READ`

Returns roles and their permissions, ordered by rank.

### GET `/roles/:id`
Requires: `ROLE:READ`

### POST `/roles`
Creates a custom role. Requires: `ROLE:CREATE`

**Body:**
```json
{
  "name": "SUPPORT_LEAD",            // required
  "rank": 50,                        // required, 1-99
  "description": "Lead support staff"
}
```

### PUT `/roles/:id/permissions`
Fully replaces the role's permission set. Requires: `ROLE:UPDATE`

**Body:**
```json
{
  "permissions": [
    { "resource": "ORDER", "actions": ["READ", "UPDATE"] }
  ]
}
```

### DELETE `/roles/:id`
Requires: `ROLE:DELETE`. Cannot delete system roles or roles currently assigned to users.

---

## 5. Categories
**Base Path:** `/categories`

### GET `/categories/tree`
Returns full nested structure (cached). Public.

### GET `/categories/:id`
Returns category data. Public.

### POST `/categories`
Requires: `CATEGORY:CREATE`

**Body:**
```json
{
  "name": "Electronics",             // required
  "slug": "electronics",
  "description": "All electronic devices",
  "parentId": null
}
```

### PATCH `/categories/:id`
Requires: `CATEGORY:UPDATE`

### DELETE `/categories/:id`
Soft-deletes the category. Requires: `CATEGORY:DELETE`

---

## 6. Products
**Base Path:** `/products`

### GET `/products`
Public.

**Query Params:** `page`, `limit`, `categoryId`, `includeSubcategories`, `search`, `isFeatured`, `minPrice`, `maxPrice`

### GET `/products/slug/:slug`
Public. Cached. Returns product with variants.

### GET `/products/:id`
Public. Cached. Returns product with variants.

### POST `/products`
Requires: `PRODUCT:CREATE`

**Body:** Requires basic product fields and at least one variant.
```json
{
  "name": "T-Shirt",                 // required
  "categoryId": "cat_123",           // required
  "description": "Comfortable cotton t-shirt",
  "variants": [                      // at least one required
    {
      "sku": "TS-RED-M",
      "price": 19.99,
      "stock": 50,
      "size": "M",
      "color": "Red"
    }
  ]
}
```

### PATCH `/products/:id`
Requires: `PRODUCT:UPDATE`

### DELETE `/products/:id`
Soft delete. Requires: `PRODUCT:DELETE`

### Variant Management

#### POST `/products/:id/variants`
Add a variant. Requires: `PRODUCT:UPDATE`

**Body:**
```json
{
  "sku": "TS-BLU-L",
  "price": 19.99,
  "stock": 30,
  "size": "L",
  "color": "Blue"
}
```

#### PATCH `/products/:id/variants/:variantId`
Update a variant. Requires: `PRODUCT:UPDATE`

#### DELETE `/products/:id/variants/:variantId`
Soft-delete a variant. Requires: `PRODUCT:UPDATE`

---

## 7. Cart
**Base Path:** `/cart` | **Access:** Authenticated (Customer only)

### GET `/cart`
Requires: `CART:READ`. Creates an empty cart if none exists.

### POST `/cart/items`
Atomically reserves stock. Requires: `CART:CREATE`

**Body:**
```json
{
  "variantId": "var_123",            // required
  "quantity": 2                      // required
}
```

### PATCH `/cart/items/:itemId`
Updates quantity or releases item reservation. Requires: `CART:UPDATE`

### DELETE `/cart/items/:itemId`
Releases item reservation. Requires: `CART:DELETE`

### DELETE `/cart`
Empties the cart and releases all reservations. Requires: `CART:DELETE`

### POST `/cart/checkout`
Converts reservations to hard stock deductions and creates an order. Requires: `ORDER:CREATE`

**Body:**
```json
{
  "shippingAddress": "123 Main St, City, Country", // required
  "notes": "Leave at front door"
}
```

---

## 8. Orders
**Base Path:** `/orders` | **Access:** Authenticated

### POST `/orders`
Direct "buy now" checkout (bypasses cart). Requires: `ORDER:CREATE`

**Body:**
```json
{
  "items": [                        // required
    { "variantId": "var_123", "quantity": 2 }
  ],
  "shippingAddress": "123 Main St, City, Country", // required
  "notes": "Handle with care"
}
```

### GET `/orders`
Requires: `ORDER:READ`. Customers only see their own orders. Staff can filter by customerId.

### GET `/orders/:id`
Requires: `ORDER:READ`. Customers only see their own orders.

### POST `/orders/:id/cancel`
Customer-only endpoint to cancel a `PENDING` or `CONFIRMED` order. Restocks items.

**Body:**
```json
{
  "note": "Changed my mind"
}
```

### PATCH `/orders/:id/status`
Staff endpoint for FSM-validated order transitions. Requires: `ORDER:UPDATE`

**Body:**
```json
{
  "status": "PROCESSING",           // PENDING, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED, REFUNDED, FAILED
  "note": "Order is being processed"
}
```

---

## 9. Payments
**Base Path:** `/payments` | **Access:** Authenticated

### POST `/payments`
Processes payment and confirms the order. Requires: `PAYMENT:CREATE`

**Body:**
```json
{
  "orderId": "ord_123",             // required
  "provider": "MOCK",               // required
  "cardNumber": "4111111111111111"  // required
}
```

### GET `/payments`
Requires: `PAYMENT:READ`. Customer scoping applies.

### GET `/payments/:id`
Requires: `PAYMENT:READ`. Customer scoping applies.

### POST `/payments/:id/refund`
Transitions order to REFUNDED and restocks items. Requires: `PAYMENT:UPDATE` (Staff only).

**Body:**
```json
{
  "note": "Refund requested by customer"
}
```

---

## 10. Delivery
**Base Path:** `/deliveries` | **Access:** Authenticated (Staff only)

### POST `/deliveries`
Requires: `DELIVERY:CREATE`

**Body:**
```json
{
  "orderId": "ord_123",             // required
  "address": "123 Main St, City",   // required
  "carrier": "FedEx",               // required
  "trackingNumber": "TRK123456"     // required
}
```

### GET `/deliveries`
Requires: `DELIVERY:READ`

### GET `/deliveries/:id`
Requires: `DELIVERY:READ`

### PATCH `/deliveries/:id`
Updates delivery status (transitions to DELIVERED automatically updates the parent order). Requires: `DELIVERY:UPDATE`

**Body:**
```json
{
  "status": "SHIPPED"               // required
}
```

---

## 11. Settings
**Base Path:** `/settings` | **Access:** Authenticated (Staff only)

### GET `/settings`
Returns system configurations (cached). Requires: `SETTINGS:READ`

### GET `/settings/:key`
Returns a specific configuration key (cached). Requires: `SETTINGS:READ`

### PUT `/settings/:key`
Creates or updates a configuration key. Requires: `SETTINGS:UPDATE`

**Body:**
```json
{
  "value": "123",                   // required
  "category": "general",            // required
  "description": "Max items per page"
}
```

### DELETE `/settings/:key`
Requires: `SETTINGS:DELETE`
```
