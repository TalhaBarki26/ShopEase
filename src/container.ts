import { openDatabase } from './data/database';
import { SqliteProductRepository } from './data/SqliteProductRepository';
import { SqliteOrderRepository } from './data/SqliteOrderRepository';
import { ProductValidator } from './business/catalog/ProductValidator';
import { CatalogService, ProductAdminService } from './business/catalog/ProductServices';
import {
  BulkItemDiscount, FestivalDiscount, FlatDiscountOverAmount, PercentageDiscount,
} from './business/pricing/DiscountRules';
import { PriceCalculator } from './business/pricing/PriceCalculator';
import { CardPayment, CashOnDelivery, PaymentRegistry, WalletPayment } from './business/payment/PaymentMethods';
import { EmailNotifier, MultiChannelNotifier, SmsNotifier } from './business/notification/Notifiers';
import { OrderService } from './business/orders/OrderService';

// =================================================================
// COMPOSITION ROOT (Dependency Inversion)
// This is the ONLY place where concrete low-level classes are
// created and plugged into the high-level services.
// To move from SQLite to another database we change this file only.
// =================================================================
// @solid:DIP2:start
export function buildContainer(dbFile: string) {
  const db = openDatabase(dbFile);
  const productRepo = new SqliteProductRepository(db);   // concrete low-level class
  const orderRepo = new SqliteOrderRepository(db);       // concrete low-level class

  const pricing = new PriceCalculator([
    new PercentageDiscount('SAVE10', 10),
    new FlatDiscountOverAmount('FLAT500', 5000, 500),
    new BulkItemDiscount('BULK3', 3, 15),
    new FestivalDiscount(),                               // added later (OCP) – nothing else changed
  ]);
  const payments = new PaymentRegistry([new CardPayment(), new CashOnDelivery(), new WalletPayment()]);
  const email = new EmailNotifier();
  const sms = new SmsNotifier();

  return {
    catalog: new CatalogService(productRepo),
    productAdmin: new ProductAdminService(productRepo, productRepo, new ProductValidator()),
    orders: new OrderService(productRepo, productRepo, orderRepo, pricing, payments,
                             new MultiChannelNotifier([email, sms])),
    pricing,
    payments,
    notifications: { email, sms },
  };
}
// @solid:DIP2:end

export type Container = ReturnType<typeof buildContainer>;
