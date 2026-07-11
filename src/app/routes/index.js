import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes.js";
import usersRoutes from "../modules/users/users.routes.js";
import staffRoutes from "../modules/staff/staff.routes.js";
import productsRoutes from "../modules/products/products.routes.js";
import categoriesRoutes from "../modules/categories/categories.routes.js";
import ordersRoutes from "../modules/orders/orders.routes.js";
import paymentsRoutes from "../modules/payments/payments.routes.js";
import cartRoutes from "../modules/cart/cart.routes.js";
import deliveryRoutes from "../modules/delivery/delivery.routes.js";
import rolesRoutes from "../modules/roles/roles.routes.js";
import settingsRoutes from "../modules/settings/settings.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", usersRoutes);
router.use("/staff", staffRoutes);
router.use("/products", productsRoutes);
router.use("/categories", categoriesRoutes);
router.use("/orders", ordersRoutes);
router.use("/payments", paymentsRoutes);
router.use("/cart", cartRoutes);
router.use("/deliveries", deliveryRoutes);
router.use("/roles", rolesRoutes);
router.use("/settings", settingsRoutes);

export default router;