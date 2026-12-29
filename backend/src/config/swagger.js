const idParam = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string" },
};

const paginationParams = [
  { name: "page", in: "query", schema: { type: "integer", default: 1 } },
  { name: "limit", in: "query", schema: { type: "integer", default: 10 } },
];

const authRequired = [{ bearerAuth: [] }];

export const swaggerSpec = {
  openapi: "3.0.3",
  info: {
    title: "UAWay API",
    version: "1.0.0",
    description:
      "Full REST API documentation for the UAWay platform (auth, events, orders, service requests, marketplace, specialists, news, and admin).",
  },
  servers: [
    { url: "http://localhost:3030", description: "Local / Docker" },
    { url: "https://uaway.eu", description: "Production" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      Order: {
        type: "object",
        properties: {
          _id: { type: "string" },
          eventId: { type: "string" },
          activeEventID: { type: "string" },
          userName: { type: "string", example: "Olena Kovalenko" },
          userEmail: {
            type: "string",
            format: "email",
            example: "olena@example.com",
          },
          userPhone: { type: "string", example: "+31 6 12345678" },
          bookingSeats: { type: "integer", minimum: 1, example: 2 },
          priceTotal: { type: "number", example: 50 },
          status: { type: "string", enum: ["new", "accept", "reject"] },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      CreateOrderInput: {
        type: "object",
        required: ["activeEventID", "bookingSeats", "userName", "userEmail"],
        properties: {
          activeEventID: {
            type: "string",
            description:
              "ActiveEvent ObjectId or virtual schedule occurrence ID",
          },
          bookingSeats: { type: "integer", minimum: 1, example: 2 },
          userName: {
            type: "string",
            minLength: 2,
            example: "Olena Kovalenko",
          },
          userEmail: {
            type: "string",
            format: "email",
            example: "olena@example.com",
          },
          userPhone: { type: "string", example: "+31 6 12345678" },
        },
      },
      UpdateOrderDetailsInput: {
        type: "object",
        properties: {
          userName: { type: "string", minLength: 2 },
          userEmail: { type: "string", format: "email" },
          userPhone: { type: "string" },
          bookingSeats: { type: "integer", minimum: 1 },
          activeEventID: { type: "string" },
        },
      },
    },
  },
  paths: {
    // --- System ---
    "/health": {
      get: {
        tags: ["System"],
        summary: "Health check for MongoDB and Redis",
        responses: {
          200: { description: "Service is healthy" },
          503: { description: "Service is degraded" },
        },
      },
    },

    // --- Auth ---
    "/api/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a new user",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password", "name"],
                properties: {
                  name: { type: "string" },
                  email: { type: "string", format: "email" },
                  password: { type: "string", format: "password" },
                },
              },
            },
          },
        },
        responses: {
          201: { description: "User registered" },
          400: { description: "Validation error" },
          429: { description: "Rate limit exceeded" },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Login and obtain JWT token",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", format: "password" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Authenticated successfully" },
          401: { description: "Invalid credentials" },
          429: { description: "Rate limit exceeded" },
        },
      },
    },
    "/api/auth/logout": {
      post: {
        tags: ["Auth"],
        summary: "Logout and invalidate current token version",
        security: authRequired,
        responses: {
          200: { description: "Logged out" },
          401: { description: "Unauthorized" },
        },
      },
    },

    // --- Verification ---
    "/api/verification/email": {
      post: {
        tags: ["Verification"],
        summary: "Verify user email",
        responses: {
          200: { description: "Email verified" },
          400: { description: "Invalid token" },
        },
      },
    },

    // --- Profile ---
    "/api/profile/user": {
      get: {
        tags: ["Profile"],
        summary: "Get current user profile",
        security: authRequired,
        responses: { 200: { description: "Current user profile" } },
      },
      put: {
        tags: ["Profile"],
        summary: "Update current user profile",
        security: authRequired,
        responses: { 200: { description: "Profile updated" } },
      },
    },
    "/api/profile/avatar": {
      post: {
        tags: ["Profile"],
        summary: "Upload user avatar (multipart/form-data: avatar)",
        security: authRequired,
        responses: { 200: { description: "Avatar uploaded" } },
      },
    },

    // --- Users ---
    "/api/users": {
      get: {
        tags: ["Users"],
        summary: "List all users (admin)",
        security: authRequired,
        parameters: paginationParams,
        responses: { 200: { description: "Users list" } },
      },
    },
    "/api/users/{id}": {
      patch: {
        tags: ["Users"],
        summary: "Update user (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "User updated" } },
      },
      delete: {
        tags: ["Users"],
        summary: "Delete user (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "User deleted" } },
      },
    },
    "/api/users/favorites/toggle": {
      post: {
        tags: ["Users"],
        summary: "Toggle favorite item",
        security: authRequired,
        responses: { 200: { description: "Favorites updated" } },
      },
    },
    "/api/users/favorites": {
      get: {
        tags: ["Users"],
        summary: "Get favorite items",
        security: authRequired,
        responses: { 200: { description: "Favorite items list" } },
      },
    },
    "/api/users/favorites-ids": {
      get: {
        tags: ["Users"],
        summary: "Get favorite item IDs",
        security: authRequired,
        responses: { 200: { description: "Favorite IDs list" } },
      },
    },

    // --- Public ---
    "/api/public/specialists": {
      get: {
        tags: ["Public"],
        summary: "List public specialists",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/specialists/{id}": {
      get: {
        tags: ["Public"],
        summary: "Get public specialist by ID",
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/products": {
      get: {
        tags: ["Public"],
        summary: "List public products",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/products_with_limits": {
      get: {
        tags: ["Public"],
        summary: "List public products with limits",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/products/{id}": {
      get: {
        tags: ["Public"],
        summary: "Get public product by ID",
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/services": {
      get: {
        tags: ["Public"],
        summary: "List public services",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/active-events": {
      get: {
        tags: ["Public"],
        summary: "List public active events",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/active-events/{id}": {
      get: {
        tags: ["Public"],
        summary: "Get public active event by ID",
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/testimonials": {
      get: {
        tags: ["Public"],
        summary: "List public testimonials",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/service-categories": {
      get: {
        tags: ["Public"],
        summary: "List public service categories",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/product-categories": {
      get: {
        tags: ["Public"],
        summary: "List public product categories",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/public/sitemap-data": {
      get: {
        tags: ["Public"],
        summary: "Get sitemap data",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/sitemap-data": {
      get: {
        tags: ["Sitemap"],
        summary: "Get sitemap data",
        responses: { 200: { description: "OK" } },
      },
    },

    // --- Events ---
    "/api/events": {
      get: {
        tags: ["Events"],
        summary: "List events (seller/admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Events"],
        summary: "Create event with up to 3 images (seller/admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/events/{id}": {
      get: {
        tags: ["Events"],
        summary: "Get event by ID (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
      put: {
        tags: ["Events"],
        summary: "Update event (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Events"],
        summary: "Delete event (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },

    // --- Active Events ---
    "/api/active-events": {
      get: {
        tags: ["Active Events"],
        summary: "List active event slots (seller/admin)",
        security: authRequired,
        parameters: [
          { name: "eventId", in: "query", schema: { type: "string" } },
          ...paginationParams,
        ],
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Active Events"],
        summary: "Create active event slot (seller/admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/active-events/{id}": {
      get: {
        tags: ["Active Events"],
        summary: "Get active event slot by ID (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
      put: {
        tags: ["Active Events"],
        summary: "Update active event slot (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Active Events"],
        summary: "Delete active event slot (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },

    // --- Event Schedules ---
    "/api/event-schedules": {
      get: {
        tags: ["Event Schedules"],
        summary: "List event schedules (seller/admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Event Schedules"],
        summary: "Create event schedule (seller/admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/event-schedules/{id}": {
      patch: {
        tags: ["Event Schedules"],
        summary: "Update event schedule (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Event Schedules"],
        summary: "Delete event schedule (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },

    // --- Orders ---
    "/api/orders": {
      get: {
        tags: ["Orders"],
        summary: "List all orders (admin only)",
        security: authRequired,
        parameters: paginationParams,
        responses: { 200: { description: "Paginated orders list" } },
      },
      post: {
        tags: ["Orders"],
        summary: "Create a ticket booking order (atomic seat reservation)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/CreateOrderInput" },
            },
          },
        },
        responses: {
          201: {
            description: "Order created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Order" },
              },
            },
          },
          400: { description: "Validation error or not enough seats" },
        },
      },
    },
    "/api/orders/organizer": {
      get: {
        tags: ["Orders Cabinet"],
        summary: "Get ticket orders for organizer's own events",
        security: authRequired,
        parameters: [
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["all", "new", "accept", "reject"],
            },
          },
          { name: "eventId", in: "query", schema: { type: "string" } },
          { name: "search", in: "query", schema: { type: "string" } },
          ...paginationParams,
        ],
        responses: { 200: { description: "Organizer orders list" } },
      },
    },
    "/api/orders/admin/all": {
      get: {
        tags: ["Orders Cabinet"],
        summary: "Get all ticket orders across all organizers (admin only)",
        security: authRequired,
        parameters: [
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["all", "new", "accept", "reject"],
            },
          },
          { name: "eventId", in: "query", schema: { type: "string" } },
          { name: "search", in: "query", schema: { type: "string" } },
          ...paginationParams,
        ],
        responses: { 200: { description: "All orders list" } },
      },
    },
    "/api/orders/{id}": {
      get: {
        tags: ["Orders"],
        summary: "Get order by ID (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
      patch: {
        tags: ["Orders"],
        summary: "Update order fields (admin)",
        security: authRequired,
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateOrderDetailsInput" },
            },
          },
        },
        responses: {
          200: { description: "Updated" },
          409: { description: "Rejected order seats cannot be changed" },
        },
      },
      delete: {
        tags: ["Orders"],
        summary: "Delete order and return booked seats (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },
    "/api/orders/{id}/status": {
      patch: {
        tags: ["Orders Cabinet"],
        summary:
          "Atomically update order status (idempotent, releases seats on reject)",
        security: authRequired,
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["status"],
                properties: {
                  status: { type: "string", enum: ["new", "accept", "reject"] },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Updated" },
          409: { description: "Invalid transition or conflict" },
        },
      },
    },
    "/api/orders/{id}/details": {
      patch: {
        tags: ["Orders Cabinet"],
        summary: "Update order details (recalculates priceTotal server-side)",
        security: authRequired,
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/UpdateOrderDetailsInput" },
            },
          },
        },
        responses: {
          200: { description: "Updated" },
          409: { description: "Cannot change seats/slot of rejected order" },
        },
      },
    },

    // --- Service Requests ---
    "/api/service-requests/quick-respond": {
      post: {
        tags: ["Service Requests"],
        summary: "Quick respond to offer via signed offerToken",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/service-requests/specialist/{specialistId}/reviews": {
      get: {
        tags: ["Service Requests"],
        summary: "Get reviews for a specialist",
        parameters: [
          {
            name: "specialistId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/service-requests": {
      post: {
        tags: ["Service Requests"],
        summary: "Create service request (authenticated)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/service-requests/my": {
      get: {
        tags: ["Service Requests"],
        summary: "Get my service requests",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/service-requests/incoming": {
      get: {
        tags: ["Service Requests Cabinet"],
        summary: "Get incoming service requests (seller/admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/service-requests/admin/all": {
      get: {
        tags: ["Service Requests Cabinet"],
        summary: "Get all service requests (admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/service-requests/admin/specialists": {
      get: {
        tags: ["Service Requests Cabinet"],
        summary: "Search specialists for cloning request (admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/service-requests/specialist/availability": {
      patch: {
        tags: ["Service Requests Cabinet"],
        summary: "Update specialist availability status",
        security: authRequired,
        responses: { 200: { description: "Updated" } },
      },
    },
    "/api/service-requests/blacklist": {
      post: {
        tags: ["Service Requests Cabinet"],
        summary: "Toggle blacklist entry",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/service-requests/{id}/clone": {
      post: {
        tags: ["Service Requests Cabinet"],
        summary: "Clone service request to another specialist (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Cloned" } },
      },
    },
    "/api/service-requests/{id}/status": {
      patch: {
        tags: ["Service Requests Cabinet"],
        summary: "Update service request status (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
    },
    "/api/service-requests/{id}/respond": {
      patch: {
        tags: ["Service Requests"],
        summary: "Respond to service request from cabinet",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/service-requests/{id}/complete": {
      patch: {
        tags: ["Service Requests"],
        summary: "Complete service request",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Completed" } },
      },
    },
    "/api/service-requests/{id}/review": {
      post: {
        tags: ["Service Requests"],
        summary: "Submit review for service request",
        security: authRequired,
        parameters: [idParam],
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/service-requests/{id}": {
      patch: {
        tags: ["Service Requests Cabinet"],
        summary: "Update service request details (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
    },

    // --- Specialists ---
    "/api/specialists": {
      get: {
        tags: ["Specialists"],
        summary: "List specialists (seller/admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Specialists"],
        summary: "Create specialist (seller/admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/specialists/{id}": {
      get: {
        tags: ["Specialists"],
        summary: "Get specialist by ID (owner/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
      put: {
        tags: ["Specialists"],
        summary: "Update specialist (owner/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Specialists"],
        summary: "Delete specialist (owner/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },
    "/api/specialists/{id}/moderation": {
      patch: {
        tags: ["Specialists"],
        summary: "Moderate specialist (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Moderated" } },
      },
    },

    // --- Products ---
    "/api/products": {
      get: {
        tags: ["Products"],
        summary: "List products",
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Products"],
        summary: "Create product with up to 3 images (seller/admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/products/stats": {
      get: {
        tags: ["Products"],
        summary: "Get products stats (seller/admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/products/{id}": {
      get: {
        tags: ["Products"],
        summary: "Get product by ID",
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
      put: {
        tags: ["Products"],
        summary: "Update product (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Products"],
        summary: "Delete product (seller/admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },

    // --- News ---
    "/api/news": {
      get: {
        tags: ["News"],
        summary: "List all news",
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["News"],
        summary: "Create news article (admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/news/{idOrSlug}": {
      get: {
        tags: ["News"],
        summary: "Get news article by ID or slug",
        parameters: [
          {
            name: "idOrSlug",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/news/{id}": {
      put: {
        tags: ["News"],
        summary: "Update news article (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["News"],
        summary: "Delete news article (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },

    // --- Categories ---
    "/api/categories": {
      get: {
        tags: ["Categories"],
        summary: "List news categories",
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Categories"],
        summary: "Create news category (seller/admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/categories/{id}": {
      get: {
        tags: ["Categories"],
        summary: "Get news category by ID",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
      put: {
        tags: ["Categories"],
        summary: "Update news category",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Categories"],
        summary: "Delete news category",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },
    "/api/product-categories": {
      get: {
        tags: ["Categories"],
        summary: "List product categories (seller/admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Categories"],
        summary: "Create product category (seller/admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/product-categories/{id}": {
      get: {
        tags: ["Categories"],
        summary: "Get product category by ID",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
      put: {
        tags: ["Categories"],
        summary: "Update product category",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Categories"],
        summary: "Delete product category",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },
    "/api/service-categories": {
      get: {
        tags: ["Categories"],
        summary: "List service categories (seller/admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Categories"],
        summary: "Create service category (seller/admin)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/service-categories/{id}": {
      get: {
        tags: ["Categories"],
        summary: "Get service category by ID",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "OK" } },
      },
      put: {
        tags: ["Categories"],
        summary: "Update service category",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Categories"],
        summary: "Delete service category",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },

    // --- Role Requests ---
    "/api/role-requests": {
      get: {
        tags: ["Role Requests"],
        summary: "List role requests (admin)",
        security: authRequired,
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Role Requests"],
        summary: "Create role request (authenticated)",
        security: authRequired,
        responses: { 201: { description: "Created" } },
      },
    },
    "/api/role-requests/{id}": {
      patch: {
        tags: ["Role Requests"],
        summary: "Update role request status (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Updated" } },
      },
      delete: {
        tags: ["Role Requests"],
        summary: "Delete role request (admin)",
        security: authRequired,
        parameters: [idParam],
        responses: { 200: { description: "Deleted" } },
      },
    },

    // --- Testimonials ---
    "/api/testimonials": {
      get: {
        tags: ["Testimonials"],
        summary: "List testimonials",
        responses: { 200: { description: "OK" } },
      },
      post: {
        tags: ["Testimonials"],
        summary: "Create testimonial",
        responses: { 201: { description: "Created" } },
      },
    },

    // --- Stats ---
    "/api/stats": {
      get: {
        tags: ["Stats"],
        summary: "Get platform stats",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/stats/user-interest": {
      post: {
        tags: ["Stats"],
        summary: "Increment user interest counter",
        responses: { 200: { description: "OK" } },
      },
    },
    "/api/stats/specialists-interest": {
      post: {
        tags: ["Stats"],
        summary: "Increment specialists interest counter",
        responses: { 200: { description: "OK" } },
      },
    },
  },
};
