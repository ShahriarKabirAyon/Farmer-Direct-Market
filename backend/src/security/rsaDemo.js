// RSA with small numbers, only for learning.
// The "n" after a number means BigInt: JavaScript's type for very big whole numbers.
 
// 1. Choose two different prime numbers. These are secret.
const p = 61n;
const q = 53n;
 
// 2. n is part of both keys. It can be public.
const n = p * q;
 
// 3. TODO (you write this): phi = (p - 1) * (q - 1). This is secret.
//    Tip: write 1n, not 1.
const phi = (p - 1n) * (q - 1n);
 
// 4. e is the public number. It must share no factor with phi.
const e = 17n;
 
// 5. d is the private number. It is the number where (d * e) % phi === 1.
//    Here we simply try 1, 2, 3, ... until we find it.
const findPrivateNumber = (e, phi) => {
  for (let d = 1n; d < phi; d++) {
    if ((d * e) % phi === 1n) {
      return d;
    }
  }
  throw new Error("No private number found. Check phi in step 3.");
};
 
const d = findPrivateNumber(e, phi);
 
// 6. TODO (you write this): cipher = message to the power e, then remainder by n.
//    Tip: power is **, remainder is %.
const encrypt = (message) => {
    return (message ** e) % n;
};
 
// 7. TODO (you write this): message = cipher to the power d, then remainder by n.
const decrypt = (cipher) => {
    return (cipher ** d) % n;
};
 
// Test it with the letter "A". A computer stores "A" as the number 65.
const message = BigInt("A".charCodeAt(0));
const cipher = encrypt(message);
const result = decrypt(cipher);
 
console.log("Public key  (n, e):", n, e);
console.log("Private key (n, d):", n, d);
console.log("Message   :", message);
console.log("Encrypted :", cipher);
console.log("Decrypted :", result, "=", String.fromCharCode(Number(result)));
console.log(result === message && cipher !== message ? "RSA WORKS" : "NOT YET, check your TODO lines");
 