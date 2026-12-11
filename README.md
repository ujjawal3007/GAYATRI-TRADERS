🌾 Gayatri Traders — Full-Stack B2B & B2C E-Commerce Platform

A production-ready, full-stack commercial e-commerce web application built for a rice trading business. Designed with a separated Backend & Frontend architecture, the platform supports both retail (B2C) customer orders and bulk (B2B) quotation workflows with multi-layer authentication and tamper-proof payment processing.
🔗 Live Website: https://gayatri-traders-47rr.onrender.com/
💻 Repository: github.com/ujjawal3007/GAYATRI-TRADERS

✨ Key Features


🔐 Multi-Layer Authentication & Security

• Dual Login Flow: Supports both Google OAuth 2.0 social login and traditional email/password authentication.
• Email OTP Verification: Automated 6-digit OTP verification powered by Nodemailer before account activation.
• JWT Session Management: Secure token-based authentication protecting user profiles, cart operations, and order history.
• Role-Based Access Control (RBAC): Dedicated middleware separating regular customer access from Admin privileges.

🛒 B2C Retail & B2B Bulk Workflows

• Product Catalog & Discovery: Browse curated rice varieties (Our Rice), explore the sourcing process (Process), and save items to a persistent Wishlist or Cart.
• Tamper-Proof Checkout: Enforces server-side price recalculation before order creation to prevent client-side price manipulation.
• Dual Payment Options: Integrated Razorpay Payment Gateway (with signature verification) alongside Cash on Delivery (COD).
• Live Order Tracking: Dedicated Track Order flow allowing customers to check real-time order status.
• Admin Dashboard: Manage product inventory, update pricing, and process incoming B2C orders and B2B bulk inquiries.

🛠️ Tech Stack

• Frontend: HTML5, CSS3, Vanilla JavaScript (ES6+)
• Backend: Node.js, Express.js (RESTful API & MVC Architecture)
• Database: MongoDB & Mongoose
• Authentication & Email: JSON Web Tokens (JWT), Google OAuth 2.0, Nodemailer
• Payments & Deployment: Razorpay SDK, Render Cloud Hosting

📂 Project Structure

Show Code
Download diagram SVG

⚙️ Local Setup & Installation

1. Clone the repository:bash
git clone https://github.com/ujjawal3007/GAYATRI-TRADERS.git
cd GAYATRI-TRADERS
Use code with caution.
2. Install dependencies:bash
npm install
Use code with caution.
3. Configure Environment Variables:
Create a .env file in the root/Backend directory and add:env
PORT=3000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
GOOGLE_CLIENT_ID=your_google_oauth_client_id
GOOGLE_CLIENT_SECRET=your_google_oauth_secret
EMAIL_USER=your_gmail_address
EMAIL_PASS=your_app_password_or_oauth_token
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
Use code with caution.
4. Run the server:bash
npm start
Use code with caution.

👨‍💻 Author

Ujjawal Singh
• GitHub: @ujjawal3007
• LeetCode: ujjawal2105
• LinkedIn: Ujjawal Singh
