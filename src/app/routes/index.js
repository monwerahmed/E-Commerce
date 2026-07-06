import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes.js";
import usersRoutes from "../modules/users/users.routes.js";
import staffRoutes from "../modules/staff/staff.routes.js";
import productsRoutes from "../modules/products/products.routes.js";
import categoriesRoutes from "../modules/categories/categories.routes.js"

const router = Router();
//console.log("Index is working");
router.use("/auth", authRoutes);
router.use("/users", usersRoutes);
router.use("/staff", staffRoutes);
router.use("/products", productsRoutes);
router.use("/categories", categoriesRoutes);
 
// Future modules — wire up here as they're built:
// router.use("/orders", ordersRoutes);
// router.use("/payments", paymentsRoutes);

export default router;