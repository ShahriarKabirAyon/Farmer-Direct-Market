// Checks that our password hashing works. Run: node src/security/passwordTest.js
const { pbkdf2, hashPassword, checkPassword } = require("./passwordHash");

const check = (name, passed) => {
  console.log(passed ? "PASS" : "FAIL", "-", name);
  if (!passed) process.exitCode = 1;
};

// Known answers for PBKDF2-HMAC-SHA256 with password "password" and salt "salt"
const answers = {
  1: "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b",
  4096: "c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a",
};
for (const [rounds, answer] of Object.entries(answers)) {
  const result = pbkdf2("password", Buffer.from("salt"), Number(rounds)).toString("hex");
  check(`known answer for ${rounds} rounds`, result === answer);
}

const saved = hashPassword("my secret password");
console.log("Saved:", saved);

check("the right password is accepted", checkPassword("my secret password", saved));
check("a wrong password is refused", !checkPassword("my secret passwore", saved));
check("same password, different salt, different hash", hashPassword("my secret password") !== saved);
