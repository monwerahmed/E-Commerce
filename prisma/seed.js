// prisma/seed.js

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import * as dotenv from "dotenv";
import pg from "pg";
import bcrypt from "bcryptjs";
import { ROLE_DEFINITIONS } from "../src/app/constants/rolePermissions.js";

dotenv.config();

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({
  adapter,
  log: ["query", "info", "warn", "error"],
});

// ========================================
// HELPERS
// ========================================

/**
 * Upserts a Role row and all of its RolePermission grants.
 * Run once at seed time — this is the ONLY place that writes
 * RolePermission rows; everyone holding a role shares these grants.
 */
async function upsertRoleWithPermissions({ name, rank, description, isSystem, permissions }) {
  const role = await prisma.role.upsert({
    where: { name },
    update: { rank, description, isSystem: !!isSystem },
    create: { name, rank, description, isSystem: !!isSystem },
  });

  for (const perm of permissions) {
    await prisma.rolePermission.upsert({
      where: { roleId_resource: { roleId: role.id, resource: perm.resource } },
      update: { actions: perm.actions },
      create: { roleId: role.id, resource: perm.resource, actions: perm.actions },
    });
  }

  return role;
}

/**
 * Creates a User + Customer, and links them to the CUSTOMER role via
 * UserRole. No permission rows are written here — the CUSTOMER role's
 * RolePermission grants (seeded above) apply automatically.
 */
async function createCustomer({ email, password, firstName, lastName, phone, roleId }) {
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      password,
      firstName,
      lastName,
      phone,
      userType: "CUSTOMER",
      emailVerified: true,
      isActive: "ACTIVE",
    },
  });

  await prisma.customer.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId } },
    update: {},
    create: { userId: user.id, roleId },
  });

  return user;
}

/**
 * Creates a User + Staff, and links them to the given role via UserRole.
 */
async function createStaff({
  email,
  password,
  firstName,
  lastName,
  staffId,
  designation,
  department,
  roleId,
}) {
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      password,
      firstName,
      lastName,
      userType: "STAFF",
      emailVerified: true,
      isActive: "ACTIVE",
    },
  });

  const staff = await prisma.staff.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      staffId,
      designation,
      department,
    },
  });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId } },
    update: {},
    create: { userId: user.id, roleId },
  });

  return staff;
}

async function main() {
  console.log("🚀 Starting database seeding...\n");

  // ========================================
  // 1. SEED ROLES + ROLE PERMISSIONS
  // ========================================
  console.log("🔑 Seeding roles and permissions...");

  const roleIdByName = {};

  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await upsertRoleWithPermissions(roleDef);
    roleIdByName[roleDef.name] = role.id;
    console.log(`  ✅ ${roleDef.name} (rank ${roleDef.rank}) — ${roleDef.permissions.length} resource grants`);
  }

  console.log("\n✅ Roles and permissions seeded successfully!\n");

  const hashedPassword = await bcrypt.hash("Admin@123456", 10);

  // ========================================
  // 2. SEED CUSTOMER
  // ========================================
  console.log("👤 Creating default customer...");

  await createCustomer({
    email: "customer@test.com",
    password: hashedPassword,
    firstName: "Test",
    lastName: "Customer",
    phone: "+1234567890",
    roleId: roleIdByName.CUSTOMER,
  });

  console.log("  ✅ Customer created and linked to CUSTOMER role\n");

  // ========================================
  // 3. SEED STAFF — ONE PER ROLE
  // ========================================
  console.log("👤 Creating staff accounts for each role...");

  const staffSeeds = [
    {
      email: "owner@ecommerce.com",
      firstName: "System",
      lastName: "Owner",
      staffId: "OWNER-001",
      designation: "System Owner",
      department: "Executive",
      role: "OWNER",
    },
    {
      email: "admin@ecommerce.com",
      firstName: "System",
      lastName: "Admin",
      staffId: "ADMIN-001",
      designation: "Administrator",
      department: "Operations",
      role: "ADMIN",
    },
    {
      email: "manager@ecommerce.com",
      firstName: "Store",
      lastName: "Manager",
      staffId: "MANAGER-001",
      designation: "Store Manager",
      department: "Operations",
      role: "MANAGER",
    },
    {
      email: "staff@ecommerce.com",
      firstName: "General",
      lastName: "Staff",
      staffId: "STAFF-001",
      designation: "Fulfillment Associate",
      department: "Warehouse",
      role: "STAFF",
    },
    {
      email: "support@ecommerce.com",
      firstName: "Customer",
      lastName: "Support",
      staffId: "SUPPORT-001",
      designation: "Support Agent",
      department: "Customer Service",
      role: "SUPPORT",
    },
  ];

  for (const s of staffSeeds) {
    await createStaff({
      ...s,
      password: hashedPassword,
      roleId: roleIdByName[s.role],
    });
    console.log(`  ✅ ${s.role} created (${s.email})`);
  }

  console.log("");

  // ========================================
  // 4. SEED CATEGORIES
  // ========================================
  console.log("📂 Seeding categories...");

  const categories = [
    { name: "Electronics", slug: "electronics", description: "Electronic devices" },
    { name: "Clothing", slug: "clothing", description: "Fashion and apparel" },
    { name: "Books", slug: "books", description: "Books and publications" },
    { name: "Home & Living", slug: "home-living", description: "Home decor" },
    { name: "Sports", slug: "sports", description: "Sports equipment" },
  ];

  const createdCategories = {};

  for (const cat of categories) {
    const existing = await prisma.category.findUnique({
      where: { slug: cat.slug },
    });

    if (!existing) {
      const created = await prisma.category.create({ data: cat });
      createdCategories[cat.name] = created.id;
      console.log(`  ✅ Created: ${cat.name}`);
    } else {
      createdCategories[cat.name] = existing.id;
      console.log(`  ⏩ Already exists: ${cat.name}`);
    }
  }

  console.log("\n✅ Categories seeded successfully!\n");

  // ========================================
  // 5. SEED PRODUCTS WITH VARIANTS
  // ========================================
  console.log("📦 Seeding products with variants...");

  const products = [
    {
      name: "Classic T-Shirt",
      slug: "classic-tshirt",
      description: "Comfortable cotton t-shirt",
      categoryName: "Clothing",
      images: ["tshirt.jpg"],
      isActive: true,
      isFeatured: true,
      variants: [
        { sku: "TSHIRT-S-RED", size: "S", color: "Red", stock: 50, reservedStock: 0, price: 1999, comparePrice: 2499 },
        { sku: "TSHIRT-M-RED", size: "M", color: "Red", stock: 80, reservedStock: 0, price: 1999, comparePrice: 2499 },
        { sku: "TSHIRT-L-RED", size: "L", color: "Red", stock: 60, reservedStock: 0, price: 1999, comparePrice: 2499 },
        { sku: "TSHIRT-S-BLUE", size: "S", color: "Blue", stock: 40, reservedStock: 0, price: 1999, comparePrice: 2499 },
        { sku: "TSHIRT-M-BLUE", size: "M", color: "Blue", stock: 70, reservedStock: 0, price: 1999, comparePrice: 2499 },
      ],
    },
    {
      name: "iPhone 15 Pro",
      slug: "iphone-15-pro",
      description: "Latest iPhone with A17 chip",
      categoryName: "Electronics",
      images: ["iphone15.jpg"],
      isActive: true,
      isFeatured: true,
      variants: [
        { sku: "IP15-128-BLK", size: null, color: "Black", stock: 30, reservedStock: 0, price: 119999, comparePrice: 129999 },
        { sku: "IP15-256-BLK", size: null, color: "Black", stock: 20, reservedStock: 0, price: 129999, comparePrice: 139999 },
        { sku: "IP15-128-WHT", size: null, color: "White", stock: 25, reservedStock: 0, price: 119999, comparePrice: 129999 },
      ],
    },
    {
      name: "The Great Gatsby",
      slug: "great-gatsby",
      description: "Classic novel by F. Scott Fitzgerald",
      categoryName: "Books",
      images: ["gatsby.jpg"],
      isActive: true,
      isFeatured: false,
      variants: [
        { sku: "BOOK-GATSBY-HC", size: null, color: "Hardcover", stock: 100, reservedStock: 0, price: 1499, comparePrice: 1999 },
        { sku: "BOOK-GATSBY-PB", size: null, color: "Paperback", stock: 200, reservedStock: 0, price: 999, comparePrice: 1499 },
      ],
    },
  ];

  let productsCreated = 0;
  let variantsCreated = 0;

  for (const productData of products) {
    const categoryId = createdCategories[productData.categoryName];
    if (!categoryId) {
      console.log(`  ⚠️ Category not found: ${productData.categoryName}`);
      continue;
    }

    const existing = await prisma.product.findUnique({
      where: { slug: productData.slug },
    });

    let product;
    if (!existing) {
      product = await prisma.product.create({
        data: {
          name: productData.name,
          slug: productData.slug,
          description: productData.description,
          categoryId,
          images: productData.images,
          isActive: productData.isActive,
          isFeatured: productData.isFeatured,
        },
      });
      productsCreated++;
      console.log(`  ✅ Created product: ${productData.name}`);
    } else {
      product = existing;
      console.log(`  ⏩ Product exists: ${productData.name}`);
    }

    for (const variantData of productData.variants) {
      const existingVariant = await prisma.productVariant.findUnique({
        where: { sku: variantData.sku },
      });

      if (!existingVariant) {
        await prisma.productVariant.create({
          data: {
            productId: product.id,
            sku: variantData.sku,
            size: variantData.size,
            color: variantData.color,
            stock: variantData.stock,
            reservedStock: variantData.reservedStock,
            price: variantData.price,
            comparePrice: variantData.comparePrice,
          },
        });
        variantsCreated++;
      }
    }
  }

  console.log(`  ✅ ${productsCreated} products with ${variantsCreated} variants created\n`);

  // ========================================
  // 6. SEED SYSTEM SETTINGS
  // ========================================
  console.log("⚙️ Seeding system settings...");

  const settings = [
    { key: "site_name", value: "E-Commerce Store", category: "GENERAL", description: "Website name" },
    { key: "site_description", value: "Your one-stop shop", category: "GENERAL", description: "Website description" },
    { key: "contact_email", value: "support@ecommerce.com", category: "CONTACT", description: "Support email" },
    { key: "currency", value: "USD", category: "PAYMENT", description: "Default currency" },
    { key: "tax_rate", value: 7, category: "PAYMENT", description: "Tax rate (percentage)" },
    { key: "shipping_cost", value: 599, category: "SHIPPING", description: "Default shipping cost (cents)" },
    { key: "free_shipping_threshold", value: 5000, category: "SHIPPING", description: "Free shipping threshold (cents)" },
  ];

  let settingsCreated = 0;

  for (const setting of settings) {
    const existing = await prisma.systemSetting.findUnique({
      where: { key: setting.key },
    });

    if (!existing) {
      await prisma.systemSetting.create({ data: setting });
      settingsCreated++;
    }
  }

  console.log(`✅ ${settingsCreated} system settings seeded successfully!\n`);

  // ========================================
  // SUMMARY
  // ========================================
  console.log("🎉 Database seeding completed successfully!");
  console.log("=========================================");
  console.log("\n📋 Default Logins (password: Admin@123456):");
  console.log("  Owner:     owner@ecommerce.com");
  console.log("  Admin:     admin@ecommerce.com");
  console.log("  Manager:   manager@ecommerce.com");
  console.log("  Staff:     staff@ecommerce.com");
  console.log("  Support:   support@ecommerce.com");
  console.log("  Customer:  customer@test.com");
  console.log("\n📊 Seeding Summary:");
  console.log(`  ✅ ${ROLE_DEFINITIONS.length} roles seeded with their permission grants`);
  console.log(`  ✅ ${staffSeeds.length} staff accounts (one per role)`);
  console.log(`  ✅ 1 customer account`);
  console.log(`  ✅ ${Object.keys(createdCategories).length} categories`);
  console.log(`  ✅ ${productsCreated} products`);
  console.log(`  ✅ ${variantsCreated} product variants`);
  console.log(`  ✅ ${settingsCreated} system settings`);
  console.log("\n💡 All prices are stored in cents (e.g., $19.99 = 1999 cents)");
}

main()
  .catch((e) => {
    console.error("❌ Error during seeding:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });