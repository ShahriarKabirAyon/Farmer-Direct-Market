# Farmer Direct Market

An online marketplace where farmers sell directly to customers. Made for the CSE447 Lab Project at BRAC University. Private data is encrypted before it is saved in the database.

## Security features

- RSA-2048 for user information, ECC (EC-ElGamal on secp256k1) for posts and other text
- SHA-256 and HMAC to detect changed data, also changed order totals, gift card balances and discounts
- Passwords hashed with PBKDF2-HMAC-SHA256 and a random salt
- RSA, ECC, SHA-256, HMAC, PBKDF2 and TOTP are written from scratch in `backend/src/security`
- Two-step login for every user, with an authenticator app
- Key management with encrypted private keys. All four keys can be rotated by the admin
- Separate rights for admin, seller and customer
- Sessions in HttpOnly cookies, stored only as hashes

## What you need

- Node.js (tested with version 24)
- MongoDB running on your computer
- An authenticator app on your phone, such as Google Authenticator

## Setup

1. Copy `backend/.env.example` to `backend/.env`. Change the values only if your MongoDB runs somewhere else.

2. Install the backend, create the master key and create the admin account (only once). Choose your own admin password:

   ```
   cd backend
   npm install
   node src/security/createMasterKey.js
   node src/createAdmin.js admin@gmail.com YourPassword
   ```

3. Install the frontend:

   ```
   cd ../frontend
   npm install
   ```

The master key is saved in `backend/.env`. Keep a private backup. Without it the encrypted data cannot be opened. Never upload this file.

## Updating from an older version

Keep your old `backend/.env`, because it has your master key. Then run this once in the `backend` folder, with the server stopped:

```
node src/security/sealOldData.js
```

It adds the new seals to old orders, gift cards and wallets. A new database does not need this step.

## Run

Use two terminals.

```
cd backend
npm run dev
```

```
cd frontend
npm run dev
```

Open http://localhost:5173. At the first login, the website shows a setup key for the authenticator app.

The registration page creates customers and sellers only. A seller needs approval from an admin.

## Tests

Run these in the `backend` folder:

```
npm test
npm run check-db
```

The first one tests RSA, ECC, HMAC, PBKDF2 and TOTP. The second one checks that all private values in the database are encrypted and unchanged.
