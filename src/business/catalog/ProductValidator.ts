import { NewProduct, ShopError } from '../../domain/models';

// =================================================================
// S — SINGLE RESPONSIBILITY PRINCIPLE
// "A class should have only one reason to change."
//
// The product feature is split into classes that each do ONE job:
//   ProductValidator        -> checks that product data is valid
//   ProductAdminService     -> business rules for create/update/delete
//   SqliteProductRepository -> SQL / persistence (data tier)
//   productRoutes           -> HTTP request/response (API layer)
// If the validation rules change, only ProductValidator changes.
// If we switch from SQLite to MySQL, only the repository changes.
// =================================================================
// @solid:SRP:start
export class ProductValidator {
  /** Returns a list of problems; an empty list means the data is valid. */
  validate(p: Partial<NewProduct>, partial = false): string[] {
    const errors: string[] = [];
    const has = (k: keyof NewProduct) => p[k] !== undefined;

    if (!partial || has('name')) {
      if (typeof p.name !== 'string' || p.name.trim().length < 2) errors.push('Name must have at least 2 characters');
    }
    if (!partial || has('price')) {
      if (typeof p.price !== 'number' || !(p.price > 0)) errors.push('Price must be a positive number');
    }
    if (!partial || has('stock')) {
      if (!Number.isInteger(p.stock) || (p.stock as number) < 0) errors.push('Stock must be a whole number ≥ 0');
    }
    if (has('category') && (typeof p.category !== 'string' || !p.category.trim())) {
      errors.push('Category cannot be empty');
    }
    return errors;
  }

  assertValid(p: Partial<NewProduct>, partial = false): void {
    const errors = this.validate(p, partial);
    if (errors.length) throw new ShopError(errors.join('; '));
  }
}
// @solid:SRP:end
