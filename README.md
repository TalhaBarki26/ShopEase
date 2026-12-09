# ShopEase – 3-Tier Online Store with SOLID Design Principles

## What is ShopEase? (in simple words)
ShopEase is an **online shop website**. Customers can browse products, search them, put them in a cart, use a
discount coupon and place an order, paying by card, cash on delivery or a wallet. The shop owner gets an **admin
page** to add new products, change prices and stock, remove old products and see every order that came in.

### What problem does it solve?
* **For a small shop owner:** selling only in person or through WhatsApp messages is slow and error-prone. Prices
  get mixed up, stock runs out without anyone noticing, and orders get lost. ShopEase keeps all products, prices,
  stock and orders in one place, and the stock goes down automatically when someone buys.
* **For customers:** they can see what is available and its price at any time, add things to a cart, get the
  discount applied correctly and receive a confirmation by email/SMS. There's no need to call or wait for a reply.
* **For the business as it grows:** most shop software becomes hard to change. Adding a new type of discount or a
  new payment method often breaks something else. ShopEase is built in **separate layers** (what the user sees, the
  business rules, and the database) and follows the **SOLID principles**, so new features can be added without
  rewriting or breaking what already works. For example, a new Eid sale coupon was added by writing one new piece of
  code, without touching the price calculator.

### Is it safe and reliable?
* All prices, discounts and stock checks happen on the **server**, not in the customer's browser, so nobody can
  change a price on their side.
* **16 automatic tests** check the main features every time the code changes, and GitHub Actions runs them
  automatically before each update goes live on **AWS** (Amazon's cloud).

---

Software Architecture project. ShopEase is a small online shopping website (product catalogue, cart, coupons,
checkout, admin CRUD) whose code is designed around **all five SOLID principles**. A live page (`/solid.html`) runs
the code for each principle on the server and shows the **source code + its real output**, which is used as proof.

| | |
|---|---|
| **Architecture** | 3-tier: Browser (HTML/CSS/JS) → Node.js/Express/TypeScript API + business services → SQLite database |
| **CRUD** | Products: Create / Read / Update / Delete (Admin page + REST API) |
| **SOLID** | S – ProductValidator / ProductAdminService · O – DiscountRule + PriceCalculator · L – PaymentMethod subclasses · I – IProductReader / IProductWriter / IStockUpdater · D – OrderService + container.ts |
| **Tests** | 16 automated tests (Vitest + Supertest) |
| **CI/CD** | GitHub Actions: build → test → smoke test → deploy to AWS EC2 over SSH |
| **Cloud** | AWS EC2 (Ubuntu) + Node 24 + pm2 + nginx (port 80) |

## Pages
| URL | What |
|---|---|
| `/` | Shop – search, filter, cart, coupons, checkout |
| `/admin.html` | Admin – product CRUD, orders, notifications (**login required**) |
| `/login.html` | Admin login (email + password) |
| `/solid.html` | **SOLID proof** – code + live output for S, O, L, I, D (`?only=srp` shows a single one) |
| `/architecture.html` | 3-tier diagram, request flow, REST API list |
| `/health` | Health check |

## Admin login (only the shop owner)
The admin page and the admin-only API calls (create / update / delete products, list orders, notifications) need a login.
Visitors who are not logged in are sent to `/login.html`; API calls without a login get `401`. The shop itself stays public.

* The email and password are **not stored in the code or on GitHub**. They live only in a private `.env` file on the
  server, and only a salted **scrypt hash** of the password is kept there.
* After a correct login the server sets an `HttpOnly`, `SameSite=Strict` session cookie, valid for 8 hours. **Log out** ends it.
* After 5 wrong passwords from the same address, login is blocked for 15 minutes.
* If no admin account has been set up, nobody can log in (the admin page stays locked).

**Set or change the admin account** (on the server, inside the project folder):
```bash
npm run build
npm run set-admin        # asks for the email and the password (typing is hidden)
pm2 restart shopease
```
Run `npm run set-admin` again at any time to change the email or password.

## Where each SOLID principle is in the code
| Principle | Files | Idea |
|---|---|---|
| **S** Single Responsibility | `src/business/catalog/ProductValidator.ts`, `ProductServices.ts`, `src/data/SqliteProductRepository.ts`, `src/api/routes.ts` | validation, business rules, SQL and HTTP are separate classes |
| **O** Open/Closed | `src/business/pricing/DiscountRules.ts`, `PriceCalculator.ts` | new coupon = new `DiscountRule` class; `PriceCalculator` never changes |
| **L** Liskov Substitution | `src/business/payment/PaymentMethods.ts` | Card / COD / Wallet are interchangeable through `PaymentMethod` |
| **I** Interface Segregation | `src/data/interfaces.ts` | small role interfaces instead of one fat repository |
| **D** Dependency Inversion | `src/business/orders/OrderService.ts`, `src/container.ts` | `OrderService` depends on interfaces; concrete classes are wired in the composition root |

Search the code for `@solid:` to jump to every marked snippet.

## Run locally
Requires **Node.js 22.13+ (Node 24 recommended)** – it uses the built-in `node:sqlite` module.
```bash
npm install
npm run build
npm start            # http://localhost:3000
npm test             # runs the 16 tests
```
Development mode with auto-reload: `npm run dev`.

## Upload to GitHub (CI runs automatically)
1. Create an **empty** repository named `shopease` on GitHub.
2. In this folder:
   ```bash
   git init
   git add .
   git commit -m "ShopEase: 3-tier shop with SOLID principles"
   git branch -M main
   git remote add origin https://github.com/<your-username>/shopease.git
   git push -u origin main
   ```
3. Open the **Actions** tab → workflow *CI/CD – build, test and deploy to AWS EC2* runs: install → build → 16 tests
   → smoke test. Take a screenshot of the green run.

## Deploy on AWS EC2 (free tier)
1. AWS Console → **EC2 → Launch instance**: Ubuntu Server 24.04, `t2.micro` / `t3.micro`, create a key pair (`.pem`).
   In *Network settings* allow **SSH (22)** and **HTTP (80)** from anywhere.
2. Connect (EC2 Instance Connect in the browser, or `ssh -i key.pem ubuntu@<public-ip>`), then run:
   ```bash
   git clone https://github.com/<your-username>/shopease.git
   bash shopease/deploy/ec2-setup.sh <your-username>
   ```
   The script installs Node 24, pm2 and nginx, builds the app, starts it and prints the live URL.
3. Open `http://<public-ip>/` and `http://<public-ip>/solid.html`. Give this link/IP to the instructor.
4. **Automatic deployment (CD):** in GitHub → *Settings → Secrets and variables → Actions* add
   `EC2_HOST` (public IP), `EC2_USER` (`ubuntu`) and `EC2_SSH_KEY` (contents of the `.pem` file).
   Every push to `main` now builds, tests and redeploys to EC2.
5. **HTTPS:** in the instance's security group add an inbound rule **HTTPS (443)** from anywhere, then run
   ```bash
   bash ~/shopease/deploy/enable-https.sh
   ```
   It gets a free Let's Encrypt certificate for the public IP (6-day certificate, renewed automatically)
   and makes the site available at `https://<public-ip>/` (plain `http://` keeps working).
6. Tip: allocate an **Elastic IP** to the instance so the IP does not change after a restart.

A `Dockerfile` is also included if you prefer AWS App Runner / ECS.

## Project structure
```
public/                 PRESENTATION TIER (browser)
  index.html admin.html solid.html architecture.html  css/  js/
src/
  api/routes.ts         API layer – HTTP only
  business/             BUSINESS TIER
    catalog/            ProductValidator, CatalogService, ProductAdminService      (S, I)
    pricing/            DiscountRule classes, PriceCalculator                       (O)
    payment/            PaymentMethod + Card / COD / Wallet                        (L)
    notification/       INotifier + Email / SMS                                    (D)
    orders/             OrderService                                               (D)
    solid/              SolidDemoService – runs the live SOLID demos
  data/                 DATA TIER – interfaces (I), SQLite + in-memory repositories
  container.ts          composition root (D)
  app.ts server.ts
tests/                  Vitest unit + API tests
deploy/                 EC2 setup script + nginx config
.github/workflows/      CI/CD pipeline
docs/screenshots/       proof screenshots
```
