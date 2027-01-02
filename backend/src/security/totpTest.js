// Checks our codes against the examples in the TOTP standard (RFC 6238).
// Run: node src/security/totpTest.js
const { createSecret, codeForStep, currentStep, findCodeStep } = require("./totp");

const check = (name, passed) => {
  console.log(passed ? "PASS" : "FAIL", "-", name);
  if (!passed) process.exitCode = 1;
};

const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // "12345678901234567890"
const examples = [
  [59, "287082"],
  [1111111109, "081804"],
  [1111111111, "050471"],
  [1234567890, "005924"],
  [2000000000, "279037"],
  [20000000000, "353130"],
];

examples.forEach(([seconds, code]) => {
  check(`code at second ${seconds}`, codeForStep(secret, Math.floor(seconds / 30)) === code);
});

const mine = createSecret();
check("the current code is accepted", findCodeStep(mine, codeForStep(mine, currentStep())) !== null);
check("an old code is refused", findCodeStep(mine, codeForStep(mine, currentStep() - 5)) === null);
